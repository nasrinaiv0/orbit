plugins { id("com.android.application"); id("org.jetbrains.kotlin.android") }
android {
    namespace = "com.orbit.launcher"
    compileSdk = 36
    defaultConfig { applicationId = "com.orbit.launcher"; minSdk = 26; targetSdk = 36; versionCode = 1; versionName = "1.0.0" }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    kotlinOptions { jvmTarget = "17" }
    sourceSets.getByName("main").assets.srcDir("../generated/assets")
}
dependencies { implementation("androidx.webkit:webkit:1.14.0") }
