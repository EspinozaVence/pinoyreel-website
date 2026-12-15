CREATE DATABASE IF NOT EXISTS pinoyreel_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE pinoyreel_db;

CREATE TABLE IF NOT EXISTS users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(190) NOT NULL UNIQUE,
    role ENUM('user','admin') NOT NULL DEFAULT 'user',
    password_hash VARCHAR(255) NOT NULL,
    profile_picture VARCHAR(255) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS movies (
    movie_id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    year SMALLINT UNSIGNED NOT NULL,
    genre VARCHAR(120) NOT NULL,
    rating DECIMAL(2,1) NOT NULL DEFAULT 0.0,
    actors VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    icon VARCHAR(20) NOT NULL DEFAULT '🎬',
    poster_url VARCHAR(255) NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS reviews (
    review_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    movie_id INT NOT NULL,
    rating TINYINT UNSIGNED NOT NULL,
    comment TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_reviews_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    CONSTRAINT fk_reviews_movie FOREIGN KEY (movie_id) REFERENCES movies(movie_id) ON DELETE CASCADE
) ENGINE=InnoDB;

INSERT IGNORE INTO movies (movie_id, title, year, genre, rating, actors, description, icon) VALUES
(1, 'Hello, Love, Goodbye', 2019, 'Drama / Romance', 4.8, 'Kathryn Bernardo, Alden Richards', 'A heartfelt story about two Filipino overseas workers who meet in Hong Kong and face difficult choices about love, dreams, and their future.', '❤️'),
(2, 'Four Sisters and a Wedding', 2013, 'Family / Comedy-Drama', 4.7, 'Shaina Magdayao, Bea Alonzo, Toni Gonzaga', 'Four sisters reunite for their brother’s wedding and discover old family conflicts, secrets, and the importance of staying together.', '👨‍👩‍👧‍👦'),
(3, 'On the Job', 2013, 'Crime / Thriller', 4.6, 'Gerald Anderson, Joel Torre, Piolo Pascual', 'A crime thriller following prisoners temporarily released to carry out contract killings while investigators uncover a larger conspiracy.', '🔎'),
(4, 'That Thing Called Tadhana', 2014, 'Romance / Drama', 4.5, 'Angelica Panganiban, JM de Guzman', 'A woman dealing with heartbreak travels to Sagada and unexpectedly finds comfort and friendship along the way.', '🏔️'),
(5, 'Heneral Luna', 2015, 'Historical / Drama', 4.9, 'John Arcilla, Mon Confiado', 'A historical drama portraying General Antonio Luna and his struggle for unity during the Philippine-American War.', '🇵🇭'),
(6, 'Seven Sundays', 2017, 'Family / Drama', 4.6, 'Aga Muhlach, Dingdong Dantes, Cristine Reyes', 'Four siblings come together when their father reveals that he has a serious illness, forcing them to confront family issues.', '🌅');
