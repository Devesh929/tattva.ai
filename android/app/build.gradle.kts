plugins { id("com.android.application"); id("org.jetbrains.kotlin.android") }
android {
    namespace = "ai.tattva.capture"
    compileSdk = 35
    defaultConfig { applicationId = "ai.tattva.capture"; minSdk = 26; targetSdk = 35; versionCode = 1; versionName = "0.1" }
}
