<?php
// PinoyReel database connection (XAMPP defaults).
$host = '127.0.0.1';
$dbname = 'pinoyreel_db';
$username = 'pinoyreel';
$password = 'Pinoyreelgroup3#2026'; // Change this if your MariaDB root account has a password.

$dsn = "mysql:host={$host};dbname={$dbname};charset=utf8mb4";
$options = [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES => false,
];

try {
    $pdo = new PDO($dsn, $username, $password, $options);
} catch (PDOException $e) {
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['success' => false, 'message' => 'Database connection failed. Check db.php and make sure MariaDB is running.']);
    exit;
}
