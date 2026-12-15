// PinoyReel front end connected to the PHP/MariaDB API.
let movies = [];
let reviews = [];
let currentUser = null;

async function api(action, method = 'GET', data = null) {
  const options = { method, headers: { 'Accept': 'application/json' }, credentials: 'same-origin' };
  if (data !== null) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(data);
  }
  const response = await fetch(`api.php?action=${encodeURIComponent(action)}`, options);
  const result = await response.json();
  if (!response.ok || result.success === false) throw new Error(result.message || 'Something went wrong.');
  return result;
}
function showModal(id){ const el=document.getElementById(id); if(el) el.classList.add('show'); }
function closeModal(id){ const el=document.getElementById(id); if(el) el.classList.remove('show'); }
document.addEventListener('click', e => {
  const close=e.target.closest('[data-close]'); if(close) closeModal(close.dataset.close);
  const view=e.target.closest('[data-movie-id]'); if(view) openMovie(Number(view.dataset.movieId));
  const writeMovie=e.target.closest('[data-review-movie]'); if(writeMovie) openReviewFor(Number(writeMovie.dataset.reviewMovie));
  const write=e.target.closest('#writeReviewBtn'); if(write) {
    if (!currentUser) { window.location.href='login.html'; return; }
    resetReviewEditor(); populateMovieSelect(); showModal('reviewModal');
  }
  const editReview=e.target.closest('[data-edit-review]'); if(editReview) openEditReview(Number(editReview.dataset.editReview));
  const deleteReview=e.target.closest('[data-delete-review]'); if(deleteReview) {
    const id=Number(deleteReview.dataset.deleteReview);
    if(confirm(currentUser && currentUser.role==='admin' ? 'Delete this review? This cannot be undone.' : 'Are you sure you want to delete your review?')) api('delete_review','POST',{review_id:id}).then(async()=>{reviews=(await api('reviews')).reviews;filterReviews();alert('Your review was deleted.');}).catch(err=>alert(err.message));
  }
  const logout=e.target.closest('#logoutBtn'); if(logout) {
    e.preventDefault(); api('logout','POST',{}).then(()=>{window.location.href='home.html';}).catch(err=>alert(err.message));
  }
  const toggle=e.target.closest('[data-show-register]'); if(toggle) {
    const login=document.getElementById('loginPanel'), register=document.getElementById('registerPanel');
    if(login && register) { const showRegister=register.hidden; register.hidden=!showRegister; login.hidden=showRegister; }
  }
});
document.querySelectorAll('.modal').forEach(m=>m.addEventListener('click',e=>{if(e.target===m)m.classList.remove('show');}));

function renderMovies(list=movies){
  const grid=document.getElementById('movieGrid'); if(!grid)return;
  if(!list.length){grid.innerHTML='<div class="review-card"><h3>No movies found</h3><p>Try another search or check that the movies table has data.</p></div>';return;}
  grid.innerHTML=list.map(m=>`<article class="movie-card"><div class="poster">${m.poster_url?`<img src="${escapeText(m.poster_url)}" alt="Poster for ${escapeText(m.title)}" loading="lazy">`:escapeText(m.icon || '🎬')}</div><div class="movie-body"><h3>${escapeText(m.title)}</h3><div class="meta">${escapeText(m.year)} · ${escapeText(m.genre)}</div><div class="rating">★ ${Number(m.rating).toFixed(1)}/5</div><button class="secondary-btn" data-movie-id="${Number(m.id)}">View Movie</button></div></article>`).join('');
}
function openMovie(id){
  const m=movies.find(x=>Number(x.id)===Number(id)), details=document.getElementById('movieDetails'); if(!m||!details)return;
  details.innerHTML=`<div class="movie-detail-layout"><div class="movie-detail-poster">${m.poster_url?`<img src="${escapeText(m.poster_url)}" alt="Poster for ${escapeText(m.title)}">`:`<span>${escapeText(m.icon || '🎬')}</span>`}</div><div class="movie-detail-info"><p class="eyebrow">${escapeText(m.genre).toUpperCase()}</p><h2>${escapeText(m.title)}</h2><p><strong>Year:</strong> ${escapeText(m.year)}</p><p><strong>Actors:</strong> ${escapeText(m.actors)}</p><p><strong>Rating:</strong> <span class="rating">★ ${Number(m.rating).toFixed(1)}/5</span></p><p><strong>Description:</strong> ${escapeText(m.description)}</p><button class="primary-btn" style="margin-top:18px" data-review-movie="${Number(m.id)}">Write a Review</button></div></div>`;
  showModal('movieModal');
}
let editingReviewId = null;
let currentUserId = null;
let filteredReviews = null;
function renderReviews(){
  const list=document.getElementById('reviewList');if(!list)return;
  const shown = filteredReviews === null ? reviews : filteredReviews;
  if(!shown.length){list.innerHTML='<div class="review-card"><h3>No reviews found</h3><p>Try another movie title or be the first to share your thoughts.</p></div>';return;}
  list.innerHTML=shown.map(r=>{
    const mine = currentUser && Number(r.user_id) === Number(currentUserId);
    const isAdmin = currentUser && currentUser.role === 'admin';
    return `<article class="review-card"><div class="review-top"><div><h3>${escapeText(r.movie)}</h3><div class="review-author">Reviewed by ${escapeText(r.author)}</div></div><div class="rating">${'★'.repeat(Number(r.rating))}${'☆'.repeat(5-Number(r.rating))}</div></div><p class="review-text">${escapeText(r.text)}</p>${(mine || isAdmin) ? `<div class="review-actions">${mine ? `<button type="button" class="secondary-btn" data-edit-review="${Number(r.review_id)}">Edit</button>` : ''}<button type="button" class="danger-btn" data-delete-review="${Number(r.review_id)}">Delete</button></div>` : ''}</article>`;
  }).join('');
}
function filterReviews(){
  const input=document.getElementById('reviewSearch');
  const term=input ? input.value.trim().toLocaleLowerCase() : '';
  filteredReviews = term ? reviews.filter(r => [r.movie, r.author, r.text].some(v => String(v || '').toLocaleLowerCase().includes(term))) : null;
  renderReviews();
}
function openEditReview(id){
  const review=reviews.find(r=>Number(r.review_id)===Number(id));
  if(!review || !currentUser || Number(review.user_id)!==Number(currentUserId)){alert('You can only edit your own review.');return;}
  editingReviewId=Number(id); populateMovieSelect(review.movie_id);
  document.getElementById('reviewRating').value=String(review.rating);
  document.getElementById('reviewText').value=review.text;
  document.getElementById('reviewModalTitle').textContent='Edit Your Review';
  document.getElementById('reviewSubmitBtn').textContent='Save Changes';
  showModal('reviewModal');
}
function resetReviewEditor(){
  editingReviewId=null;
  const title=document.getElementById('reviewModalTitle'), button=document.getElementById('reviewSubmitBtn');
  if(title)title.textContent='Write a Review'; if(button)button.textContent='Post Review';
  if(reviewForm)reviewForm.reset();
}

function escapeText(s){return String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function populateMovieSelect(selectedId=null){
  const select=document.getElementById('reviewMovie');if(!select)return;
  select.innerHTML=movies.map(m=>`<option value="${Number(m.id)}">${escapeText(m.title)}</option>`).join('');
  if(selectedId !== null) select.value=String(selectedId);
}
function openReviewFor(id){closeModal('movieModal');if(!currentUser){window.location.href='login.html';return;}populateMovieSelect(id);showModal('reviewModal');}

const search = document.getElementById('movieSearch');
const genreFilter = document.getElementById('genreFilter');

function getMovieGenres(movie) {
    return String(movie.genre || '')
        .split(/[,/|]+/)
        .map(genre => genre.trim())
        .filter(Boolean);
}

function loadGenres() {
    if (!genreFilter) return;

    const selected = genreFilter.value || 'all';
    const genres = [...new Set(movies.flatMap(getMovieGenres))]
        .sort((a, b) => a.localeCompare(b));

    genreFilter.innerHTML = '<option value="all">All Genres</option>';
    genres.forEach(genre => {
        const option = document.createElement('option');
        option.value = genre.toLowerCase();
        option.textContent = genre;
        genreFilter.appendChild(option);
    });

    if ([...genreFilter.options].some(option => option.value === selected)) {
        genreFilter.value = selected;
    }
}

function filterMovies() {
    const term = search ? search.value.trim().toLocaleLowerCase() : '';
    const selectedGenre = genreFilter ? genreFilter.value : 'all';

    const filtered = movies.filter(movie => {
        const searchableText = [movie.title, movie.genre, movie.actors]
            .map(value => String(value || '').toLocaleLowerCase())
            .join(' ');
        const matchesSearch = searchableText.includes(term);
        const matchesGenre = selectedGenre === 'all' ||
            getMovieGenres(movie).some(genre => genre.toLowerCase() === selectedGenre);
        return matchesSearch && matchesGenre;
    });

    renderMovies(filtered);
}

if (search) search.addEventListener('input', filterMovies);
if (genreFilter) genreFilter.addEventListener('change', filterMovies);

const loginForm = document.getElementById('loginForm');

if (loginForm) {
    loginForm.addEventListener('submit', async function(e) {
        e.preventDefault();

        try {
            const result = await api('login', 'POST', {
                email: document.getElementById('emailInput').value.trim(),
                password: document.getElementById('passwordInput').value
            });

            // Save the logged-in user
            currentUser = result.user;

            alert('Login successful!');

           // Redirect based on account role
           if (currentUser.role === 'admin') {
          window.location.href = 'admin.html';
          } else {
          window.location.href = 'account.html';
          }

          } catch (err) {
            alert(err.message);
       }
    });
}
const registerForm=document.getElementById('registerForm');
if(registerForm)registerForm.addEventListener('submit',async e=>{
  e.preventDefault();
  try {
    const result = await api('register','POST',{
      name:document.getElementById('registerName').value.trim(),
      email:document.getElementById('registerEmail').value.trim(),
      password:document.getElementById('registerPassword').value
    });

    alert(result.message || 'Account created successfully! Please log in.');
    window.location.href='login.html';
  } catch(err) {
    alert(err.message);
  }
});
const reviewForm=document.getElementById('reviewForm');
if(reviewForm)reviewForm.addEventListener('submit',async e=>{
  e.preventDefault();
  const payload={movie_id:Number(document.getElementById('reviewMovie').value),rating:Number(document.getElementById('reviewRating').value),comment:document.getElementById('reviewText').value.trim()};
  try {
    const wasEditing=Boolean(editingReviewId);
    if(wasEditing) await api('update_review','POST',{...payload,review_id:editingReviewId});
    else await api('create_review','POST',payload);
    reviews=(await api('reviews')).reviews; filteredReviews=null; renderReviews(); resetReviewEditor(); closeModal('reviewModal'); alert(wasEditing ? 'Your review was updated.' : 'Your review was saved to the database.');
  } catch(err){alert(err.message);}
});
const reviewSearchInput=document.getElementById('reviewSearch');
if(reviewSearchInput) {
  // Live search: filter reviews after every character typed or removed.
  reviewSearchInput.addEventListener('input', filterReviews);
  reviewSearchInput.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();filterReviews();}});
}
const reviewSearchBtn=document.getElementById('reviewSearchBtn'); if(reviewSearchBtn)reviewSearchBtn.addEventListener('click',filterReviews);
const clearReviewSearch=document.getElementById('clearReviewSearch'); if(clearReviewSearch)clearReviewSearch.addEventListener('click',()=>{if(reviewSearchInput)reviewSearchInput.value='';filteredReviews=null;renderReviews();});

async function initialize() {

    // Get the logged-in user first
    try {
        const userResult = await api('me');
        currentUser = userResult.user;
        currentUserId = currentUser ? Number(currentUser.user_id) : null;

        console.log('CURRENT USER:', currentUser);

    } catch (error) {
        console.error('Login session error:', error);
        currentUser = null;
    }
   // Update navigation buttons
    const navLogin = document.getElementById('loginBtn');
    const navLogout = document.getElementById('logoutBtn');

    if (navLogin) {
        navLogin.hidden = !!currentUser;
    }

    if (navLogout) {
        navLogout.hidden = !currentUser;
    }
    // Load movies
    try {
        const result = await api('movies');
        movies = result.movies || [];
        loadGenres();
    } catch (error) {
        console.error('Movies:', error);
    }

    // Load reviews
    try {
        const result = await api('reviews');
        reviews = result.reviews || [];
        currentUserId = result.current_user_id === null ? currentUserId : Number(result.current_user_id);
    } catch (error) {
        console.error('Reviews:', error);
    }

    // Account elements
    const name = document.getElementById('accountName');
    const email = document.getElementById('accountEmail');
    const access = document.getElementById('accountAccess');
    const status = document.getElementById('accountStatus');
    const login = document.getElementById('accountLogin');
    const logout = document.getElementById('logoutBtn');
    const avatar = document.getElementById('avatarInitial');

    if (currentUser) {

        if (name) name.textContent = currentUser.name;
        if (email) email.textContent = currentUser.email;
        if (access) access.textContent = 'You are logged in.';
        if (status) status.textContent = 'Active Account';

        if (login) login.hidden = true;
        if (logout) logout.hidden = false;

        if (avatar) {
            avatar.textContent =
                (currentUser.name || 'U').charAt(0).toUpperCase();
        }
        showSavedProfilePicture(currentUser.profile_picture || null);

    } else {
        showSavedProfilePicture(null);

        if (name) name.textContent = 'Guest User';
        if (email) email.textContent =
            'Please log in to access your account.';
        if (access) access.textContent =
            'You are currently browsing as a guest.';
        if (status) status.textContent = 'Guest Account';

        if (login) login.hidden = false;
        if (logout) logout.hidden = true;
    }

    // Admin navigation
    const adminLink = document.getElementById('adminNavLink');

    if (adminLink) {
        adminLink.hidden = !(
            currentUser && currentUser.role === 'admin'
        );
    }

    filterMovies();
    renderReviews();
    populateMovieSelect();

    console.log('Account initialization complete.');
}
// PROFILE PICTURE: upload the selected file to PHP and persist its path in MySQL.
const profileUpload = document.getElementById('profileUpload');

function showSavedProfilePicture(path) {
    const preview = document.getElementById('profilePreview');
    const initial = document.getElementById('avatarInitial');
    if (path && preview) {
        preview.src = path + (path.includes('?') ? '&' : '?') + 'v=' + Date.now();
        preview.hidden = false;
        if (initial) initial.hidden = true;
    } else {
        if (preview) {
            preview.removeAttribute('src');
            preview.hidden = true;
        }
        if (initial) initial.hidden = false;
    }
}

if (profileUpload) {
    profileUpload.addEventListener('change', async function () {
        const file = this.files && this.files[0];
        if (!file) return;

        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
            alert('Please select a JPG, PNG, or WebP image.');
            this.value = '';
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            alert('Please select an image that is 5 MB or smaller.');
            this.value = '';
            return;
        }
        if (!currentUser) {
            alert('Please log in before changing your profile picture.');
            this.value = '';
            return;
        }

        const formData = new FormData();
        formData.append('profile_picture', file);
        try {
            const response = await fetch('api.php?action=upload_profile_picture', {
                method: 'POST',
                body: formData,
                credentials: 'same-origin',
                headers: { 'Accept': 'application/json' }
            });
            const result = await response.json();
            if (!response.ok || !result.success) {
                throw new Error(result.message || 'Could not save the profile picture.');
            }
            currentUser = result.user;
            showSavedProfilePicture(currentUser.profile_picture);
            alert(result.message || 'Profile picture saved successfully.');
        } catch (error) {
            console.error('Profile picture upload error:', error);
            alert(error.message || 'Profile picture upload failed. Check the browser console and PHP settings.');
        } finally {
            this.value = '';
        }
    });
}

window.togglePassword = function(inputId, button) {

            const password = document.getElementById(inputId);

            if (!password || !button) return;

            if (password.type === "password") {

                password.type = "text";
                button.textContent = "🙈";
                button.setAttribute("aria-label", "Hide password");
                button.setAttribute("title", "Hide password");

            } else {

                password.type = "password";
                button.textContent = "👁";
                button.setAttribute("aria-label", "Show password");
                button.setAttribute("title", "Show password");

            }

        };
initialize();