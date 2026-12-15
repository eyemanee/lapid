plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Firebase (notifications push) : actif seulement si app/google-services.json existe.
val hasFirebase = file("google-services.json").exists()
if (hasFirebase) apply(plugin = "com.google.gms.google-services")

val keystorePath: String? = System.getenv("LAPID_KEYSTORE_FILE")
val hasKeystore = keystorePath != null && file(keystorePath).exists()
val runNumber = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()

android {
    namespace = "tc.gt.lapid"
    compileSdk = 35

    defaultConfig {
        applicationId = "tc.gt.lapid"
        minSdk = 26
        targetSdk = 35
        versionCode = runNumber
        versionName = "1.0.$runNumber"
        buildConfigField("String", "APP_URL", "\"https://lapid.gt.tc/app\"")
        buildConfigField("String", "SUPABASE_URL", "\"https://mdzgdmgrzfryyfwwgmzc.supabase.co\"")
        buildConfigField("String", "SUPABASE_KEY", "\"sb_publishable__vR4v0yKwFQ7JaOKTe4RdA_VzOfAdU5\"")
        buildConfigField("boolean", "HAS_FIREBASE", hasFirebase.toString())
    }

    signingConfigs {
        create("lapid") {
            if (hasKeystore) {
                storeFile = file(keystorePath!!)
                storePassword = System.getenv("LAPID_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("LAPID_KEY_ALIAS")
                keyPassword = System.getenv("LAPID_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = if (hasKeystore) signingConfigs.getByName("lapid") else signingConfigs.getByName("debug")
        }
    }

    buildFeatures { buildConfig = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    lint {
        checkReleaseBuilds = false
        abortOnError = false
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation(platform("com.google.firebase:firebase-bom:33.7.0"))
    implementation("com.google.firebase:firebase-messaging")
}
