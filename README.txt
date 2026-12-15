PinoyReel Reviews — MariaDB-connected website + Admin Panel

Existing public pages and shared CSS/JavaScript are retained. Admin tools use separate
admin.html and admin.js files; admin-only CSS rules are appended to style.css.

FILES
- home.html, movielist.html, reviews.html, account.html, login.html — public pages
- style.css, script.js — existing shared styles and site behavior
- admin.html, admin.js — admin movie management screen and behavior
- api.php, db.php — PHP API and database connection
- setup.sql — database setup for a NEW database
- admin_upgrade.sql — migration for an EXISTING database

RUN / SET UP
1. Extract the folder into XAMPP's htdocs, for example htdocs/pinoyreel_inspect.
2. Start Apache and MySQL in XAMPP.
3. Open phpMyAdmin and import setup.sql for a fresh database.
   If you already have PinoyReel set up, do NOT re-import the setup file. Instead,
   open admin_upgrade.sql, replace your-email@example.com with the email of your
   own registered account, and run the SQL once in phpMyAdmin. This adds the role
   column and grants admin to that account. Run this migration only once.
4. Check db.php credentials if your local MariaDB root account has a password.
5. Visit http://localhost/pinoyreel_inspect/login.html and log in to that account.
   If you were already logged in, log out and sign in again so the new role loads.
6. Open http://localhost/pinoyreel_inspect/admin.html.
7. Add, edit, and delete movies. Public movie list reads the same database.

SECURITY NOTES
- Admin actions are enforced in PHP, not just hidden in the page's JavaScript.
- Do not share your admin credentials or publish this development XAMPP setup online.
- Anyone with database access can grant admin, so protect phpMyAdmin and the database.
- Deleting a movie also deletes its reviews because of the existing foreign key cascade.
- Use a unique, strong password and configure production-grade session/CSRF protection
  and HTTPS before hosting this publicly.


ADMIN MOVIE POSTER UPLOAD
- Admins can upload JPG, PNG, or WebP poster images up to 5 MB.
- Poster files are stored under uploads/posters using generated names.
- Fresh database: setup.sql includes the poster_url column.
- Existing database: open phpMyAdmin, select pinoyreel_db, and run poster_upgrade.sql ONCE.
- Ensure PHP file_uploads is enabled and the uploads/posters folder is writable by Apache.
- The public movie cards and details use uploaded posters, falling back to the movie icon.
- While editing, leave the file chooser empty to keep the current poster.
