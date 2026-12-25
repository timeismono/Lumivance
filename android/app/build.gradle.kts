import java.net.URI

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

val internalApiBase = providers.gradleProperty("lumivanceApiBase").orElse("http://127.0.0.1:3000").get()
val internalApiUri = URI(internalApiBase)
require(
    internalApiUri.host != null && internalApiUri.rawUserInfo == null &&
        internalApiUri.rawQuery == null && internalApiUri.rawFragment == null &&
        internalApiUri.path in listOf("", "/") &&
        (internalApiUri.scheme == "https" ||
            (internalApiUri.scheme == "http" && internalApiUri.host in setOf("127.0.0.1", "10.0.2.2")))
) { "Use an HTTPS origin or a supported local development endpoint" }

android {
    namespace = "com.lumivance.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.lumivance.app"
        minSdk = 26
        targetSdk = 35
        versionCode = 89
        versionName = "1.0.0-h04.3"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        buildConfigField("boolean", "DESIGN_GALLERY_ENABLED", "false")
        // Debug/emulator loopback; physical devices override via debug extras if needed.
        buildConfigField("String", "IDENTITY_API_BASE", "\"$internalApiBase\"")
    }

    providers.gradleProperty("ownerTrustResources").orNull?.let { directory ->
        sourceSets.getByName("debug").res.srcDir(directory)
    }

    buildTypes {
        debug {
            // Side-by-side QA installation keeps the owner database and account untouched.
            if (providers.gradleProperty("lumivanceIsolated").orNull == "true") {
                applicationIdSuffix = if (providers.gradleProperty("flowQa").orNull == "true") ".flowqa" else if (providers.gradleProperty("toolQa").orNull == "true") ".toolqa" else ".dailyqa"
            }
            buildConfigField("boolean", "DESIGN_GALLERY_ENABLED", "true")
            buildConfigField("String", "IDENTITY_API_BASE", "\"$internalApiBase\"")
        }
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro",
            )
            buildConfigField("boolean", "DESIGN_GALLERY_ENABLED", "false")
            // Release must use HTTPS endpoint when identity cloud is enabled.
            buildConfigField("String", "IDENTITY_API_BASE", "\"https://invalid.local\"")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }
}

dependencies {
    implementation(files("libs/exifinterface-1.4.1.aar"))
    val composeBom = platform("androidx.compose:compose-bom:2024.12.01")
    implementation(composeBom)
    androidTestImplementation(composeBom)

    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.core:core-splashscreen:1.0.1")
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.security:security-crypto:1.1.0-alpha06")
    implementation("androidx.biometric:biometric:1.1.0")
    implementation("androidx.fragment:fragment-ktx:1.8.5")

    debugImplementation("androidx.compose.ui:ui-tooling")
    testImplementation("org.json:json:20240303")
    testImplementation("junit:junit:4.13.2")
}
