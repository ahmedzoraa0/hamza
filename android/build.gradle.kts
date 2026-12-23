import groovy.json.JsonSlurper

plugins {
    id("com.android.application") version "8.9.2"
    id("org.jetbrains.kotlin.android") version "2.1.21"
}

val meta = JsonSlurper().parse(file("../package.json")) as Map<*, *>
val semver = meta["version"].toString()
val parts = semver.split(".").map(String::toInt)

android {
    namespace = "com.aaz.player"
    compileSdk = 35
    testOptions { execution = "ANDROIDX_TEST_ORCHESTRATOR" }
    defaultConfig {
        applicationId = "com.aaz.player"
        minSdk = 24
        targetSdk = 35
        testInstrumentationRunnerArguments["clearPackageData"] = "true"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        versionName = semver
        versionCode = parts[0]*10000 + parts[1]*100 + parts[2]
    }
    buildTypes {
        debug {
            applicationIdSuffix = ".touchpreview"
            resValue("bool", "aaz_preview_build", "true")
            resValue("string", "aaz_github_repo", "")
        }
        release {
            resValue("bool", "aaz_preview_build", "false")
            resValue("string", "aaz_github_repo", "ahmedzoraa0/hamza")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    sourceSets.getByName("main") {
        java.srcDir("../desktop/android-native")
        assets.srcDir("build/mobile/assets")
        res.srcDir("build/mobile/res")
    }
}
kotlin { jvmToolchain(17) }
dependencies {
    androidTestUtil("androidx.test:orchestrator:1.5.1")
    androidTestImplementation("androidx.test:runner:1.6.2")
    androidTestImplementation("androidx.test.ext:junit:1.2.1")
    androidTestImplementation("androidx.test:core:1.6.1")
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("androidx.core:core-ktx:1.16.0")
    implementation("androidx.media3:media3-exoplayer:1.8.0")
}
val mobileAssets by tasks.registering(Exec::class) {
    commandLine("node", "assets.cjs")
    inputs.files("assets.cjs", "ui", "../js", "../public/fonts", "../public/brand", "../css/materials.css", "../desktop/assets/icon.png")
    outputs.dir("build/mobile")
}
tasks.named("preBuild") { dependsOn(mobileAssets) }
