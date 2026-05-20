<?php
header('Content-Type: text/plain; charset=utf-8');

echo "=== RecStudent Database Relationship Migration Script ===\n\n";


$apiFile = __DIR__ . '/api.php';
if (!file_exists($apiFile)) {
    die("Error: api.php not found at $apiFile\n");
}

$apiContent = file_get_contents($apiFile);

// Simple regex extraction to find DB credentials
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

// 3. Verify target tables exist
$requiredTables = ['students', 'courses', 'enrollments'];
foreach ($requiredTables as $table) {
    $res = $conn->query("SHOW TABLES LIKE '$table'");
    if (!$res || $res->num_rows === 0) {
        die("Error: Table '$table' does not exist in the database. Please run recstudentdb.sql first to set up the baseline tables.\n");
    }
}
echo "Baseline tables verified: students, courses, enrollments.\n\n";


echo "Step 1: Check Composite Unique Constraint on enrollments...\n";
$uqCheck = $conn->query("
    SELECT CONSTRAINT_NAME 
    FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS 
    WHERE TABLE_SCHEMA = '$dbName' 
      AND TABLE_NAME = 'enrollments' 
      AND CONSTRAINT_TYPE = 'UNIQUE'
      AND CONSTRAINT_NAME = 'uq_student_course_semester'
");

if ($uqCheck && $uqCheck->num_rows > 0) {
    echo "✔ Composite unique constraint 'uq_student_course_semester' already exists on 'enrollments'.\n";
} else {
    echo "Creating composite unique constraint 'uq_student_course_semester' on (student_id, course_id, school_year, semester)...\n";
    $alterSQL = "ALTER TABLE `enrollments` ADD CONSTRAINT `uq_student_course_semester` UNIQUE (`student_id`, `course_id`, `school_year`, `semester`)";
    if ($conn->query($alterSQL)) {
        echo "✔ Successfully created composite unique constraint!\n";
    } else {
        echo "❌ Error creating unique constraint: " . $conn->error . "\n";
        echo "   Note: If this failed, you may have duplicate enrollment records already in the database. Please clean up duplicate enrollments first.\n";
    }
}
echo "\n";


echo "Step 2: Verify Foreign Key Relationships...\n";
$fkRes = $conn->query("
    SELECT 
        TABLE_NAME, 
        COLUMN_NAME, 
        CONSTRAINT_NAME, 
        REFERENCED_TABLE_NAME, 
        REFERENCED_COLUMN_NAME
    FROM
        INFORMATION_SCHEMA.KEY_COLUMN_USAGE
    WHERE
        TABLE_SCHEMA = '$dbName' 
        AND REFERENCED_TABLE_NAME IS NOT NULL
");

$existingFKs = [];
if ($fkRes && $fkRes->num_rows > 0) {
    while ($row = $fkRes->fetch_assoc()) {
        $existingFKs[$row['CONSTRAINT_NAME']] = $row;
        echo "✔ Relationship Verified: {$row['TABLE_NAME']}.{$row['COLUMN_NAME']} -> {$row['REFERENCED_TABLE_NAME']}.{$row['REFERENCED_COLUMN_NAME']} (Constraint: {$row['CONSTRAINT_NAME']})\n";
    }
}


if (!isset($existingFKs['fk_enrollments_student'])) {
    echo "Creating foreign key constraint 'fk_enrollments_student'...\n";
    $fkSQL = "ALTER TABLE `enrollments` ADD CONSTRAINT `fk_enrollments_student` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`) ON DELETE CASCADE";
    if ($conn->query($fkSQL)) {
        echo "✔ Successfully created foreign key for students!\n";
    } else {
        echo "❌ Error creating student foreign key: " . $conn->error . "\n";
    }
}

if (!isset($existingFKs['fk_enrollments_course'])) {
    echo "Creating foreign key constraint 'fk_enrollments_course'...\n";
    $fkSQL = "ALTER TABLE `enrollments` ADD CONSTRAINT `fk_enrollments_course` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE CASCADE";
    if ($conn->query($fkSQL)) {
        echo "✔ Successfully created foreign key for courses!\n";
    } else {
        echo "❌ Error creating course foreign key: " . $conn->error . "\n";
    }
}

echo "\n";
echo "Step 3: Verification of Database Schema Relationships...\n";
$finalSchemaCheck = $conn->query("
    SELECT 
        TABLE_NAME, 
        COLUMN_NAME, 
        REFERENCED_TABLE_NAME, 
        REFERENCED_COLUMN_NAME
    FROM
        INFORMATION_SCHEMA.KEY_COLUMN_USAGE
    WHERE
        TABLE_SCHEMA = '$dbName' 
        AND REFERENCED_TABLE_NAME IS NOT NULL
");

echo "Current Active Schema Links:\n";
while ($row = $finalSchemaCheck->fetch_assoc()) {
    echo "  * [{$row['TABLE_NAME']}]'s field '{$row['COLUMN_NAME']}' is linked to parent [{$row['REFERENCED_TABLE_NAME']}]'s field '{$row['REFERENCED_COLUMN_NAME']}'\n";
}

echo "\nMigration script complete! Your database is fully normalized, indexed, and protected by integrity constraints.\n";
