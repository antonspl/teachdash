plugins {
	java
	id("org.springframework.boot") version "4.1.2"
	id("io.spring.dependency-management") version "1.1.7"
	id("com.diffplug.spotless") version "8.12.0"
}

group = "com.teachdash"
version = "0.0.1-SNAPSHOT"

java {
	sourceCompatibility = JavaVersion.VERSION_25
	targetCompatibility = JavaVersion.VERSION_25
}

tasks.withType<JavaCompile> {
	options.release = 25
}

val mockitoAgent = configurations.create("mockitoAgent") {
	isTransitive = false
}

repositories {
	mavenCentral()
}

dependencies {
	implementation("org.springframework.boot:spring-boot-starter-actuator")
	implementation("org.springframework.boot:spring-boot-starter-data-jdbc")
	implementation("org.springframework.boot:spring-boot-starter-flyway")
	implementation("org.springframework.boot:spring-boot-starter-mail")
	implementation("org.springframework.boot:spring-boot-starter-security")
	implementation("org.springframework.boot:spring-boot-starter-session-jdbc")
	implementation("org.springframework.boot:spring-boot-starter-validation")
	implementation("org.springframework.boot:spring-boot-starter-webmvc")
	implementation("org.flywaydb:flyway-database-postgresql")
	implementation("org.postgresql:postgresql")
	testImplementation("org.springframework.boot:spring-boot-starter-actuator-test")
	testImplementation("org.springframework.boot:spring-boot-starter-data-jdbc-test")
	testImplementation("org.springframework.boot:spring-boot-starter-flyway-test")
	testImplementation("org.springframework.boot:spring-boot-starter-security-test")
	testImplementation("org.springframework.boot:spring-boot-starter-session-jdbc-test")
	testImplementation("org.springframework.boot:spring-boot-starter-validation-test")
	testImplementation("org.springframework.boot:spring-boot-starter-webmvc-test")
	testImplementation("org.springframework.boot:spring-boot-testcontainers")
	testImplementation("org.testcontainers:testcontainers-junit-jupiter")
	testImplementation("org.testcontainers:testcontainers-postgresql")
	testImplementation("io.rest-assured:rest-assured:6.0.0")
	testImplementation("com.icegreen:greenmail-junit5:2.1.18") {
		exclude(group = "junit", module = "junit")
	}
	mockitoAgent("org.mockito:mockito-core")
	testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}

tasks.withType<Test>().configureEach {
	maxParallelForks = 2
	jvmArgs("-javaagent:${mockitoAgent.asPath}")
	// Colima: Ryuk cannot mount the host socket path; harmless elsewhere
	if (System.getenv("TESTCONTAINERS_DOCKER_SOCKET_OVERRIDE") == null) {
		environment("TESTCONTAINERS_DOCKER_SOCKET_OVERRIDE", "/var/run/docker.sock")
	}
	// -PtestShard=<i>/<n>: run only the classes of shard i (CI splits the suite over n runners).
	// The shard of a class is floorMod(String.hashCode of its top-level class name, n) + 1;
	// String.hashCode is fixed by the Java specification, so it is the same on every JVM and
	// platform. Nested and inner classes follow their outer class.
	val shardProperty = providers.gradleProperty("testShard").orNull
	if (shardProperty != null) {
		val match = Regex("^([1-9][0-9]*)/([1-9][0-9]*)$").matchEntire(shardProperty)
		val shardIndex = match?.groupValues?.get(1)?.toIntOrNull()
		val shardCount = match?.groupValues?.get(2)?.toIntOrNull()
		if (shardIndex == null || shardCount == null || shardIndex > shardCount) {
			throw GradleException("testShard must look like <i>/<n> with 1 <= i <= n, for example 1/2; got '$shardProperty'")
		}
		include { element ->
			if (element.isDirectory) {
				true
			} else {
				val topLevel = element.relativePath.pathString.removeSuffix(".class").substringBefore('$').replace('/', '.')
				Math.floorMod(topLevel.hashCode(), shardCount) + 1 == shardIndex
			}
		}
	}
}

tasks.test {
	useJUnitPlatform()
}

// A pull request runs this; tests tagged "slow" run on main only (see CONTRIBUTING.md).
val prTest by tasks.registering(Test::class) {
	description = "Runs the tests that are not tagged slow."
	group = "verification"
	testClassesDirs = sourceSets["test"].output.classesDirs
	classpath = sourceSets["test"].runtimeClasspath
	useJUnitPlatform {
		excludeTags("slow")
	}
}

spotless {
	java {
		target("src/main/**/*.java", "src/test/**/*.java")
		eclipse("4.41").configFile("config/eclipse-formatter.xml")
	}
}
