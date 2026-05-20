<?php
header('Content-Type: text/plain; charset=utf-8');

echo "=== RecStudent Database Users Table Migration Script ===\n\n";


$apiFile = __DIR__ . '/api.php';
if (!file_exists($apiFile)) {
    die("Error: api.php not found at $apiFile\n");
}

$apiContent = file_get_contents($apiFile);


$dbHost = 'localhost';
$dbUser = 'root';
$dbPass = '';
$dbName = 'recstudentdb';

if (preg_match("/define\s*\(\s*['\"]DB_HOST['\"]\s*,\s*['\"](.*?)['\"]\s*\)/i", $apiContent, $matches)) {
    $dbHost = $matches[1];
}
if (preg_match("/define\s*\(\s*['\"]DB_USER['\"]\s*,\s*['\"](.*?)['\"]\s*\)/i", $apiContent, $matches)) {
    $dbUser = $matches[1];
}
if (preg_match("/define\s*\(\s*['\"]DB_PASS['\"]\s*,\s*['\"](.*?)['\"]\s*\)/i", $apiContent, $matches)) {
    $dbPass = $matches[1];
}
if (preg_match("/define\s*\(\s*['\"]DB_NAME['\"]\s*,\s*['\"](.*?)['\"]\s*\)/i", $apiContent, $matches)) {
    $dbName = $matches[1];
}

echo "Database Settings Loaded:\n";
echo "- Host: $dbHost\n";
echo "- User: $dbUser\n";
echo "- DB Name: $dbName\n\n";


$conn = new mysqli($dbHost, $dbUser, $dbPass, $dbName);
if ($conn->connect_error) {
    die("Database Connection Failed: " . $conn->connect_error . "\n");
}
$conn->set_charset('utf8mb4');
echo "Connected successfully to MySQL database server.\n\n";


echo "Checking if 'users' table exists...\n";
$res = $conn->query("SHOW TABLES LIKE 'users'");
if (!$res || $res->num_rows === 0) {
    echo "Creating 'users' table...\n";
    $createSQL = "CREATE TABLE `users` (
      `id` INT AUTO_INCREMENT PRIMARY KEY,
      `username` VARCHAR(50) NOT NULL UNIQUE,
      `password` VARCHAR(255) NOT NULL,
      `name` VARCHAR(100) NOT NULL,
      `role` VARCHAR(50) NOT NULL DEFAULT 'Admin',
      `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;";
    
    if ($conn->query($createSQL)) {
        echo "✔ Table 'users' created successfully.\n";
    } else {
        die("❌ Error creating table: " . $conn->error . "\n");
    }
} else {
    echo "✔ Table 'users' already exists.\n";
}


echo "\nChecking for default admin account...\n";
$adminCheck = $conn->query("SELECT id FROM users WHERE username = 'admin' LIMIT 1");
if ($adminCheck && $adminCheck->num_rows === 0) {
    echo "Seeding default admin user...\n";
    $seedSQL = "INSERT INTO `users` (`id`, `username`, `password`, `name`, `role`) VALUES
    (1, 'admin', '\$2y\$10\$v89vHIKW93irpXPLHizDEekClNOLkMqltWIkUFeoRQZO0KOg7rpeO', 'Administrator', 'Admin');";
    
    if ($conn->query($seedSQL)) {
        echo "✔ Default admin user seeded successfully! (Username: admin, Password: admin123)\n";
    } else {
        echo "❌ Error seeding admin user: " . $conn->error . "\n";
    }
} else {
    echo "✔ Admin account 'admin' already exists in 'users' table.\n";
}

echo "\nMigration script complete! User authentication table and seed records are active.\n";
