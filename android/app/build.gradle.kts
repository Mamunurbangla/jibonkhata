plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "app.jibonkhata.usage"
    compileSdk = 35

    defaultConfig {
        applicationId = "app.jibonkhata.usage"
        minSdk = 26
        targetSdk = 35
        versionCode = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
        versionName = "1." + (System.getenv("GITHUB_RUN_NUMBER") ?: "0")
    }

    // সব বিল্ডে একই চাবি, যাতে নতুন সংস্করণ পুরোনোটার ওপর বসানো যায়।
    // এটি শুধু ব্যক্তিগত ব্যবহারের ডিবাগ চাবি; Play Store-এর জন্য নয়।
    signingConfigs {
        getByName("debug") {
            storeFile = file("jk-debug.keystore")
            storePassword = "android"
            keyAlias = "androiddebugkey"
            keyPassword = "android"
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation("androidx.work:work-runtime-ktx:2.10.0")
}
