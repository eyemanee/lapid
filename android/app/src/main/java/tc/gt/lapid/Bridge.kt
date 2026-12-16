package tc.gt.lapid

import android.content.Context
import androidx.webkit.JavaScriptReplyProxy
import org.json.JSONObject
import java.lang.ref.WeakReference
import java.util.concurrent.ConcurrentLinkedQueue

/** File d'actions natives (accepter un appel, ouvrir un MP, raccrocher) à transmettre à la page. */
object WebLink {
    val queue = ConcurrentLinkedQueue<String>()

    @Volatile
    private var ref: WeakReference<MainActivity>? = null

    fun attach(a: MainActivity) {
        ref = WeakReference(a)
    }

    fun detach(a: MainActivity) {
        if (ref?.get() === a) ref = null
    }

    fun alive() = ref?.get() != null

    fun activity(): MainActivity? = ref?.get()

    fun js(code: String) {
        ref?.get()?.js(code)
    }

    fun poke() = js("window.__lapidPoll&&window.__lapidPoll()")

    fun post(json: String) {
        queue.add(json)
        poke()
    }
}

/**
 * Pont page / app. Il n'est injecté que dans la page Lapid elle-même (origine appassets, cadre principal),
 * jamais dans les vidéos YouTube ou les autres contenus intégrés.
 */
class NativeBridge(private val ctx: Context) {
    private var sentToken = ""

    fun onMessage(raw: String, reply: JavaScriptReplyProxy) {
        val m = try {
            JSONObject(raw)
        } catch (e: Exception) {
            return
        }
        when (m.optString("t")) {
            "hello" -> sentToken = ""
            "poll" -> {
                val token = Push.token(ctx)
                if (token.isNotEmpty() && token != sentToken) {
                    reply.postMessage(JSONObject().put("t", "token").put("v", token).toString())
                    sentToken = token
                }
                while (true) {
                    val s = WebLink.queue.poll() ?: break
                    val d = try {
                        JSONObject(s)
                    } catch (e: Exception) {
                        continue
                    }
                    reply.postMessage(JSONObject().put("t", "intent").put("d", d).toString())
                }
            }
            "call" -> {
                val state = m.optString("state", "none")
                if (state == "none") CallService.stop(ctx)
                else CallService.start(ctx, m.optString("name", "Lapid"), state)
            }
            "screen_start" -> Screen.request(ctx, m.optString("id"), reply)
            "screen_stop" -> if (m.optString("id") == Screen.session) Screen.stop(ctx)
            "notify" -> if (!LapidApp.foreground) {
                Notifs.simple(ctx, m.optString("title", "Lapid"), m.optString("body", ""))
            }
        }
    }
}
