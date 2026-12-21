plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Số build: GitHub Actions truyền -PbuildNumber=<run_number>. Build tay mặc định = 1.
val buildNumber = (project.findProperty("buildNumber") as String?)?.toIntOrNull() ?: 1

android {
    namespace = "com.nguyenlovable.pixelart"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.nguyenlovable.pixelart"
        minSdk = 24
        targetSdk = 34
        versionCode = buildNumber
        versionName = "1.0.$buildNumber"
        buildConfigField("int", "BUILD_NUMBER", buildNumber.toString())
    }

    signingConfigs {
        // Keystore cố định nằm trong repo để mọi bản build đều cùng chữ ký => cài đè (cập nhật) được.
        create("fixed") {
            storeFile = file("pixelart.jks")
            storePassword = "pixelart123"
            keyAlias = "pixelart"
            keyPassword = "pixelart123"
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("fixed")
        }
    }

    buildFeatures { buildConfig = true }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
}
