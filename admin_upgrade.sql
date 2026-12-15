<?php
session_start();
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/db.php';

function respond($data, $status = 200) {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}
function input_data() {
    $raw = file_get_contents('php://input');
    $data = json_decode($raw, true);
    return is_array($data) ? $data : $_POST;
}
function public_user($row) {
    return [
        'user_id' => (int)$row['user_id'],
        'name' => $row['name'],
        'email' => $row['email'],
        'role' => $row['role'] ?? 'user',
        'profile_picture' => $row['profile_picture'] ?? null
    ];
}


function require_admin() {
    if (!isset($_SESSION['user']) || ($_SESSION['user']['role'] ?? 'user') !== 'admin') {
        respond(['success' => false, 'message' => 'Administrator access required.'], 403);
    }
}
function movie_payload($data) {
    $title = trim($data['title'] ?? '');
    $year = filter_var($data['year'] ?? null, FILTER_VALIDATE_INT);
    $genre = trim($data['genre'] ?? '');
    $rating = filter_var($data['rating'] ?? '0', FILTER_VALIDATE_FLOAT);
    $actors = trim($data['actors'] ?? '');
    $description = trim($data['description'] ?? '');
    $icon = trim($data['icon'] ?? '🎬');
    if ($title === '' || !$year || $year < 1888 || $year > 2200 || $genre === '' ||
        $rating === false || $rating < 0 || $rating > 5 || $actors === '' || $description === '') {
        respond(['success' => false, 'message' => 'Complete all required fields. Year must be valid and rating must be 0–5.'], 422);
    }
    return [$title, $year, $genre, $rating, $actors, $description, mb_substr($icon ?: '🎬', 0, 20)];
}

// Validate uploaded poster images and save with generated filenames.
function save_uploaded_poster() {
    if (!isset($_FILES['poster']) || $_FILES['poster']['error'] === UPLOAD_ERR_NO_FILE) return null;
    $file = $_FILES['poster'];
    if ($file['error'] !== UPLOAD_ERR_OK) respond(['success'=>false,'message'=>'Poster upload failed. Try again.'],422);
    if ($file['size'] > 5 * 1024 * 1024) respond(['success'=>false,'message'=>'Poster image must be 5 MB or smaller.'],422);
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);
    $extensions = ['image/jpeg'=>'jpg','image/png'=>'png','image/webp'=>'webp'];
    if (!isset($extensions[$mime])) respond(['success'=>false,'message'=>'Use a JPG, PNG, or WebP image.'],422);
    $folder = __DIR__ . '/uploads/posters';
    if (!is_dir($folder) && !mkdir($folder,0755,true) && !is_dir($folder)) respond(['success'=>false,'message'=>'Could not create poster upload folder.'],500);
    $filename = bin2hex(random_bytes(16)) . '.' . $extensions[$mime];
    if (!move_uploaded_file($file['tmp_name'],$folder.'/'.$filename)) respond(['success'=>false,'message'=>'Could not save poster image. Check folder permissions.'],500);
    return 'uploads/posters/'.$filename;
}

$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    if ($action === 'movies' && $method === 'GET') {
        $stmt = $pdo->query('SELECT movie_id AS id, title, year, genre, rating, actors, description, icon, poster_url FROM movies ORDER BY movie_id');
        respond(['success' => true, 'movies' => $stmt->fetchAll()]);
    }

    if ($action === 'reviews' && $method === 'GET') {
        $stmt = $pdo->prepare('SELECT r.review_id, r.user_id, r.movie_id, m.title AS movie, u.name AS author, r.rating, r.comment AS text, r.created_at FROM reviews r JOIN users u ON u.user_id = r.user_id JOIN movies m ON m.movie_id = r.movie_id ORDER BY r.created_at DESC, r.review_id DESC');
        $stmt->execute();
        respond(['success' => true, 'reviews' => $stmt->fetchAll(), 'current_user_id' => isset($_SESSION['user']) ? (int)$_SESSION['user']['user_id'] : null]);
    }

    if ($action === 'me' && $method === 'GET') {
        respond(['success' => true, 'user' => isset($_SESSION['user']) ? $_SESSION['user'] : null]);
    }

    if ($action === 'upload_profile_picture' && $method === 'POST') {
        if (!isset($_SESSION['user'])) {
            respond(['success' => false, 'message' => 'Please log in before uploading a profile picture.'], 401);
        }

        if (!isset($_FILES['profile_picture']) || $_FILES['profile_picture']['error'] === UPLOAD_ERR_NO_FILE) {
            respond(['success' => false, 'message' => 'Please choose an image first.'], 422);
        }

        $file = $_FILES['profile_picture'];
        if ($file['error'] !== UPLOAD_ERR_OK) {
            respond(['success' => false, 'message' => 'The image upload failed. Please try again.'], 422);
        }
        if ($file['size'] > 5 * 1024 * 1024) {
            respond(['success' => false, 'message' => 'Profile pictures must be 5 MB or smaller.'], 422);
        }

        $mime = (new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);
        $extensions = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
        if (!isset($extensions[$mime])) {
            respond(['success' => false, 'message' => 'Use a JPG, PNG, or WebP image.'], 422);
        }

        $folder = __DIR__ . '/uploads/profiles';
        if (!is_dir($folder) && !mkdir($folder, 0755, true) && !is_dir($folder)) {
            respond(['success' => false, 'message' => 'Could not create the profile upload folder.'], 500);
        }

        $filename = bin2hex(random_bytes(16)) . '.' . $extensions[$mime];
        if (!move_uploaded_file($file['tmp_name'], $folder . '/' . $filename)) {
            respond(['success' => false, 'message' => 'Could not save the image. Check the uploads folder permissions.'], 500);
        }

        $picturePath = 'uploads/profiles/' . $filename;
        $userId = (int)$_SESSION['user']['user_id'];
        $stmt = $pdo->prepare('UPDATE users SET profile_picture = ? WHERE user_id = ?');
        $stmt->execute([$picturePath, $userId]);

        $_SESSION['user']['profile_picture'] = $picturePath;

        respond([
            'success' => true,
            'message' => 'Profile picture saved successfully.',
            'profile_picture' => $picturePath,
            'user' => $_SESSION['user']
        ]);
    }

    if ($action === 'register' && $method === 'POST') {
        $data = input_data();
        $name = trim($data['name'] ?? '');
        $email = strtolower(trim($data['email'] ?? ''));
        $password = $data['password'] ?? '';
        if (
    $name === '' ||
    !filter_var($email, FILTER_VALIDATE_EMAIL) ||
    strlen($password) < 8 ||
    !preg_match('/[A-Z]/', $password) ||
    !preg_match('/[0-9]/', $password) ||
    !preg_match('/[^A-Za-z0-9]/', $password)
    ) {
    respond([
        'success' => false,
        'message' => 'Password must have at least 8 characters, one capital letter, one number, and one special character.'
    ], 422);
}
        $stmt = $pdo->prepare('SELECT user_id FROM users WHERE email = ?');
        $stmt->execute([$email]);
        if ($stmt->fetch()) respond(['success' => false, 'message' => 'That email already has an account. Please log in.'], 409);
        $stmt = $pdo->prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)');
        $stmt->execute([$name, $email, password_hash($password, PASSWORD_DEFAULT)]);
        // Registration creates the account only; it must not log the user in.
        // Clear any existing user session so the new account must authenticate.
        unset($_SESSION['user']);
        session_regenerate_id(true);
        respond([
            'success' => true,
            'message' => 'Account created successfully! Please log in.'
        ]);
    }

    if ($action === 'login' && $method === 'POST') {

    $data = input_data();

    $email = strtolower(trim($data['email'] ?? ''));
    $password = $data['password'] ?? '';

    $stmt = $pdo->prepare(
        'SELECT user_id, name, email, password_hash, role, profile_picture
         FROM users
         WHERE email = ?'
    );

    $stmt->execute([$email]);
    $row = $stmt->fetch();

    if (!$row || !password_verify($password, $row['password_hash'])) {

        respond([
            'success' => false,
            'message' => 'Incorrect email or password.'
        ], 401);

    }

    $user = public_user($row);

    session_regenerate_id(true);

    $_SESSION['user'] = $user;

    respond([
        'success' => true,
        'user' => $user,
        'message' => 'Logged in successfully.'
    ]);

}

    if ($action === 'logout' && $method === 'POST') {
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();
            setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'], $params['secure'], $params['httponly']);
        }
        session_destroy();
        respond(['success' => true, 'message' => 'Logged out.']);
    }

    if ($action === 'update_review' && $method === 'POST') {
        if (!isset($_SESSION['user'])) respond(['success' => false, 'message' => 'Please log in first.'], 401);
        $data = input_data();
        $id = filter_var($data['review_id'] ?? null, FILTER_VALIDATE_INT);
        $movieId = filter_var($data['movie_id'] ?? null, FILTER_VALIDATE_INT);
        $rating = filter_var($data['rating'] ?? null, FILTER_VALIDATE_INT);
        $comment = trim($data['comment'] ?? '');
        if (!$id || !$movieId || !$rating || $rating < 1 || $rating > 5 || $comment === '') {
            respond(['success' => false, 'message' => 'Please choose a movie, rating, and enter your review.'], 422);
        }
        $stmt = $pdo->prepare('UPDATE reviews SET movie_id = ?, rating = ?, comment = ? WHERE review_id = ? AND user_id = ?');
        $stmt->execute([$movieId, $rating, $comment, $id, $_SESSION['user']['user_id']]);
        if ($stmt->rowCount() === 0) {
            $check = $pdo->prepare('SELECT review_id FROM reviews WHERE review_id = ? AND user_id = ?');
            $check->execute([$id, $_SESSION['user']['user_id']]);
            if (!$check->fetch()) respond(['success' => false, 'message' => 'Review not found or you do not have permission to edit it.'], 403);
        }
        respond(['success' => true, 'message' => 'Your review was updated.']);
    }

    if ($action === 'delete_review' && $method === 'POST') {
        if (!isset($_SESSION['user'])) respond(['success' => false, 'message' => 'Please log in first.'], 401);
        $data = input_data();
        $id = filter_var($data['review_id'] ?? null, FILTER_VALIDATE_INT);
        if (!$id) respond(['success' => false, 'message' => 'Invalid review ID.'], 422);
        $stmt = $pdo->prepare('DELETE FROM reviews WHERE review_id = ? AND user_id = ?');
        $stmt->execute([$id, $_SESSION['user']['user_id']]);
        if ($stmt->rowCount() === 0) respond(['success' => false, 'message' => 'Review not found or you do not have permission to delete it.'], 403);
        respond(['success' => true, 'message' => 'Your review was deleted.']);
    }

    if ($action === 'create_review' && $method === 'POST') {
        if (!isset($_SESSION['user'])) respond(['success' => false, 'message' => 'Please log in before posting a review.'], 401);
        $data = input_data();
        $movieId = filter_var($data['movie_id'] ?? null, FILTER_VALIDATE_INT);
        $rating = filter_var($data['rating'] ?? null, FILTER_VALIDATE_INT);
        $comment = trim($data['comment'] ?? '');
        if (!$movieId || !$rating || $rating < 1 || $rating > 5 || $comment === '') {
            respond(['success' => false, 'message' => 'Choose a movie, select a rating from 1 to 5, and enter your review.'], 422);
        }
        $stmt = $pdo->prepare('SELECT movie_id FROM movies WHERE movie_id = ?');
        $stmt->execute([$movieId]);
        if (!$stmt->fetch()) respond(['success' => false, 'message' => 'The selected movie was not found.'], 404);
        $stmt = $pdo->prepare('INSERT INTO reviews (user_id, movie_id, rating, comment) VALUES (?, ?, ?, ?)');
        $stmt->execute([$_SESSION['user']['user_id'], $movieId, $rating, $comment]);
        respond(['success' => true, 'message' => 'Review posted successfully.']);
    }


    if ($action === 'admin_create_movie' && $method === 'POST') {
        require_admin(); $data = $_POST; $values = movie_payload($data);
        $posterPath = save_uploaded_poster();
        $stmt = $pdo->prepare('INSERT INTO movies (title, year, genre, rating, actors, description, icon, poster_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
        $stmt->execute(array_merge($values, [$posterPath]));
        respond(['success' => true, 'id' => (int)$pdo->lastInsertId(), 'message' => 'Movie added successfully.']);
    }

    if ($action === 'admin_update_movie' && $method === 'POST') {
        require_admin(); $data = $_POST;
        $id = filter_var($data['id'] ?? null, FILTER_VALIDATE_INT);
        if (!$id) respond(['success' => false, 'message' => 'Invalid movie ID.'], 422);
        $check = $pdo->prepare('SELECT poster_url FROM movies WHERE movie_id=?'); $check->execute([$id]); $oldMovie = $check->fetch();
        if (!$oldMovie) respond(['success' => false, 'message' => 'Movie not found.'], 404);
        $values = movie_payload($data); $posterPath = save_uploaded_poster() ?? ($oldMovie['poster_url'] ?? null);
        $values[] = $posterPath; $values[] = $id;
        $stmt = $pdo->prepare('UPDATE movies SET title=?, year=?, genre=?, rating=?, actors=?, description=?, icon=?, poster_url=? WHERE movie_id=?');
        $stmt->execute($values);
        respond(['success' => true, 'message' => 'Movie updated successfully.']);
    }

    if ($action === 'admin_delete_movie' && $method === 'POST') {
        require_admin(); $data = input_data(); $id = filter_var($data['id'] ?? null, FILTER_VALIDATE_INT);
        if (!$id) respond(['success' => false, 'message' => 'Invalid movie ID.'], 422);
        $stmt = $pdo->prepare('DELETE FROM movies WHERE movie_id=?'); $stmt->execute([$id]);
        if (!$stmt->rowCount()) respond(['success' => false, 'message' => 'Movie not found.'], 404);
        respond(['success' => true, 'message' => 'Movie deleted. Associated reviews are deleted too.']);
    }
    
    if ($action === 'logout' && $method === 'POST') {

    $_SESSION = [];

    session_destroy();

    respond([
        'success' => true,
        'message' => 'Logged out successfully.'
    ]);
}

    respond(['success' => false, 'message' => 'Unknown API action.'], 404);
} catch (PDOException $e) {
    respond(['success' => false, 'message' => 'A database operation failed. Confirm that setup.sql was imported and the table/column names match.'], 500);
}-- Run this once on an EXISTING PinoyReel database.
USE pinoyreel_db;
ALTER TABLE users ADD COLUMN role ENUM('user','admin') NOT NULL DEFAULT 'user';
-- Replace the email below with the account you own and want to make admin.
UPDATE users SET role='admin' WHERE email='your-email@example.com';
