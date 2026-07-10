import org.jetbrains.kotlin.gradle.tasks.KotlinCompile

plugins {
    kotlin("jvm") version "2.1.21"
    id("com.gradleup.shadow") version "8.3.9"
}

group = "liken8n"
version = "0.1.0"

repositories {
    mavenCentral()
}

dependencies {
    // Burp Montoya extension API (compileOnly: provided by Burp at runtime)
    compileOnly("net.portswigger.burp.extensions:montoya-api:2026.4")

    // Embedded web server for the editor UI + REST + WebSocket event stream
    implementation("io.javalin:javalin:6.7.0")

    // JSON (Kotlin data classes)
    implementation("com.fasterxml.jackson.module:jackson-module-kotlin:2.22.1")

    // Embedded Chromium for rendering the React Flow editor inside a Burp tab.
    // Native binaries are downloaded/installed by jcefmaven on first launch.
    implementation("me.friwi:jcefmaven:146.0.10")

    // Logging backend so Javalin/Jetty don't complain
    implementation("org.slf4j:slf4j-simple:2.0.16")

    testImplementation(kotlin("test"))
}

kotlin {
    jvmToolchain(21)
}

tasks.withType<KotlinCompile> {
    compilerOptions {
        freeCompilerArgs.add("-Xjvm-default=all")
    }
}

tasks.test {
    useJUnitPlatform()
}

// ---------------------------------------------------------------------------
// Frontend: build the React Flow editor and stage it into resources/web so it
// is packaged inside the extension JAR and served by the embedded server.
// ---------------------------------------------------------------------------
val frontendDir = layout.projectDirectory.dir("frontend")
// Vite's default outDir (see frontend/vite.config.ts).
val frontendOut = frontendDir.dir("dist")

val npmInstall by tasks.registering(Exec::class) {
    workingDir = frontendDir.asFile
    inputs.file(frontendDir.file("package.json"))
    inputs.file(frontendDir.file("package-lock.json"))
    outputs.dir(frontendDir.dir("node_modules"))
    val npm = if (System.getProperty("os.name").lowercase().contains("win")) "npm.cmd" else "npm"
    commandLine(npm, "ci")
}

val npmBuild by tasks.registering(Exec::class) {
    dependsOn(npmInstall)
    workingDir = frontendDir.asFile
    inputs.dir(frontendDir.dir("src"))
    inputs.file(frontendDir.file("index.html"))
    inputs.file(frontendDir.file("vite.config.ts"))
    outputs.dir(frontendOut)
    val npm = if (System.getProperty("os.name").lowercase().contains("win")) "npm.cmd" else "npm"
    commandLine(npm, "run", "build")
}

tasks.named<Jar>("jar") {
    enabled = false
}

tasks.shadowJar {
    dependsOn(npmBuild)
    // Bundle the built React editor into the JAR under /web (served from classpath).
    from(frontendOut) { into("web") }
    archiveClassifier.set("")
    archiveFileName.set("liken8n-${project.version}.jar")
    mergeServiceFiles()
    // Burp discovers the BurpExtension implementation automatically.
}

tasks.build {
    dependsOn(tasks.shadowJar)
}
