package tc.gt.lapid

import android.app.Application

class LapidApp : Application() {
    override fun onCreate() {
        super.onCreate()
        Notifs.createChannels(this)
    }
}
