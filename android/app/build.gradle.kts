import java.net.URL
import java.nio.ByteBuffer
import java.nio.ByteOrder

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

// Notifications push : actives seulement si android/app/google-services.json existe (projet Firebase).
if (file("google-services.json").exists()) {
    apply(plugin = "com.google.gms.google-services")
}

val runNumber = System.getenv("GITHUB_RUN_NUMBER")?.toIntOrNull() ?: 0

android {
    namespace = "tc.gt.lapid"
    compileSdk = 36

    defaultConfig {
        applicationId = "tc.gt.lapid"
        minSdk = 26
        // Google Play exige Android 16 (API 36) depuis le 31 août 2026.
        targetSdk = 36
        versionCode = 100 + runNumber
        versionName = "1.0.$runNumber"
    }

    val ks = System.getenv("LAPID_KEYSTORE_FILE")
    if (ks != null && file(ks).exists()) {
        signingConfigs {
            create("lapid") {
                storeFile = file(ks)
                storePassword = System.getenv("LAPID_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("LAPID_KEY_ALIAS")
                keyPassword = System.getenv("LAPID_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.findByName("lapid") ?: signingConfigs.getByName("debug")
        }
    }

    buildFeatures {
        buildConfig = true
        compose = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    packaging {
        resources.excludes += "/META-INF/{AL2.0,LGPL2.1}"
    }

    lint {
        checkReleaseBuilds = false
        abortOnError = false
    }

    sourceSets["main"].assets.srcDir(file("build/generated/lapidAssets"))
    sourceSets["main"].res.srcDir(file("build/generated/lapidRes"))
}

// Sonnerie du dépôt en ressource brute, et police Bricolage Grotesque.
val prepareLapid by tasks.registering {
    doLast {
        val repo = rootProject.projectDir.parentFile
        val genAssets = file("build/generated/lapidAssets")
        val raw = File(file("build/generated/lapidRes"), "raw").apply { mkdirs() }
        File(repo, "assets/sounds/lapid-ring.mp3").copyTo(File(raw, "lapid_ring.mp3"), overwrite = true)
        File(repo, "i18n/en.js").copyTo(File(genAssets, "i18n/en.js"), overwrite = true)
        val font = File(genAssets, "fonts/bricolage.ttf")
        if (!font.exists()) {
            font.parentFile.mkdirs()
            try {
                URL("https://github.com/google/fonts/raw/main/ofl/bricolagegrotesque/BricolageGrotesque%5Bopsz%2Cwdth%2Cwght%5D.ttf")
                    .openStream().use { input -> font.outputStream().use { input.copyTo(it) } }
            } catch (e: Exception) {
                font.delete()
                logger.warn("Lapid : police Bricolage Grotesque non téléchargée (${e.message}), police système utilisée")
            }
        }
    }
}
tasks.named("preBuild") { dependsOn(prepareLapid) }

// Google Play refuse les bibliothèques natives 64 bits qui ne sont pas alignées sur 16 Ko.
// La compilation s'arrête ici plutôt qu'au moment de l'envoi sur la Play Console.
tasks.matching { it.name == "mergeDebugNativeLibs" || it.name == "mergeReleaseNativeLibs" }.configureEach {
    doLast {
        val libs = outputs.files.asFileTree.files.filter { it.name.endsWith(".so") && ("arm64-v8a" in it.path || "x86_64" in it.path) }
        if (libs.isEmpty()) throw GradleException("Aucune bibliothèque 64 bits trouvée : le contrôle 16 Ko n'a rien vérifié")
        libs.forEach { so ->
            val b = ByteBuffer.wrap(so.readBytes()).order(ByteOrder.LITTLE_ENDIAN)
            val start = b.getLong(32).toInt()
            val size = b.getShort(54).toInt()
            repeat(b.getShort(56).toInt()) { i ->
                val p = start + i * size
                if (b.getInt(p) == 1 && b.getLong(p + 48) < 16384L) throw GradleException("${so.name} n'est pas alignée sur 16 Ko (${so.path})")
            }
            logger.lifecycle("16 Ko : ${so.parentFile.name}/${so.name} OK")
        }
    }
}

// ESSAI TEMPORAIRE : produit aussi le bundle Play pendant la compilation habituelle.
tasks.matching { it.name == "assembleDebug" }.configureEach { dependsOn("bundleRelease") }

dependencies {
    implementation(platform("androidx.compose:compose-bom:2024.12.01"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.compose.animation:animation")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    implementation("io.coil-kt:coil-compose:2.7.0")
    implementation("dev.chrisbanes.haze:haze:1.2.2")
    implementation("io.coil-kt:coil-gif:2.7.0")
    implementation("io.getstream:stream-webrtc-android:1.3.10")
    implementation(platform("com.google.firebase:firebase-bom:33.7.0"))
    implementation("com.google.firebase:firebase-messaging")
}
