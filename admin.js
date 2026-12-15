// Separate admin functionality. The PHP API enforces administrator permissions.
const adminApi = async (action, method='GET', payload=null) => {
 const options={method,credentials:'same-origin',headers:{Accept:'application/json'}};
 if(payload!==null){if(payload instanceof FormData){options.body=payload;}else{options.headers['Content-Type']='application/json';options.body=JSON.stringify(payload);}}
 const res=await fetch(`api.php?action=${encodeURIComponent(action)}`,options);
 const data=await res.json(); if(!res.ok||data.success===false)throw new Error(data.message||'Request failed.');
 return data;
};
const byId=id=>document.getElementById(id);
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let adminMovies=[];
let filteredAdminMovies=[];
function notice(message,error=false){const n=byId('adminNotice');n.textContent=message;n.classList.toggle('error',error);}
function resetMovieForm(){byId('adminMovieForm').reset();byId('adminPoster').value='';byId('adminPosterPreviewWrap').hidden=true;byId('adminMovieId').value='';byId('adminRating').value='0';byId('adminIcon').value='🎬';byId('adminFormTitle').textContent='Add a Movie';byId('adminSaveBtn').textContent='Add Movie';byId('adminCancelBtn').hidden=true;}
function loadAdminGenres(){
 const select=byId('adminGenreFilter');
 if(!select)return;
 const selected=select.value||'all';
 const genres=[...new Set(adminMovies.flatMap(movie=>String(movie.genre||'').split(/[,/|]+/).map(g=>g.trim()).filter(Boolean)))].sort((a,b)=>a.localeCompare(b));
 select.innerHTML='<option value="all">All Genres</option>'+genres.map(g=>`<option value="${safe(g.toLowerCase())}">${safe(g)}</option>`).join('');
 select.value=[...select.options].some(o=>o.value===selected)?selected:'all';
}
function renderAdminMovies(){
 const term=(byId('adminMovieSearch')?.value||'').trim().toLowerCase();
 const genre=byId('adminGenreFilter')?.value||'all';
 filteredAdminMovies=adminMovies.filter(m=>{
  const matchesText=[m.title,m.genre,m.actors].some(v=>String(v||'').toLowerCase().includes(term));
  const genres=String(m.genre||'').split(/[,/|]+/).map(g=>g.trim().toLowerCase());
  return matchesText&&(genre==='all'||genres.includes(genre));
 });
 byId('adminMovieCount').textContent=term||genre!=='all'?`${filteredAdminMovies.length} of ${adminMovies.length} movies`:`${adminMovies.length} movie${adminMovies.length===1?'':'s'}`;
 const body=byId('adminMovieRows');
 if(!filteredAdminMovies.length){body.innerHTML='<tr><td colspan="5">No matching movies found.</td></tr>';return;}
 body.innerHTML=filteredAdminMovies.map(m=>`<tr><td>${m.poster_url?`<img class="admin-row-poster" src="${safe(m.poster_url)}" alt="Poster for ${safe(m.title)}">`:`<span class="admin-row-poster-fallback">${safe(m.icon||'🎬')}</span>`}</td><td><strong>${safe(m.icon||'🎬')} ${safe(m.title)}</strong><small>${safe(m.genre)}</small></td><td>${safe(m.year)}</td><td>★ ${Number(m.rating).toFixed(1)}</td><td><div class="admin-row-actions"><button class="secondary-btn admin-edit" data-edit="${Number(m.id)}">Edit</button><button class="admin-delete" data-delete="${Number(m.id)}">Delete</button></div></td></tr>`).join('');
}
async function refreshAdminMovies(){
 const data=await adminApi('movies');adminMovies=data.movies||[];
 loadAdminGenres();
 renderAdminMovies();
}
byId('adminMovieSearch').addEventListener('input',renderAdminMovies);
byId('adminGenreFilter').addEventListener('change',renderAdminMovies);
byId('adminMovieRows').addEventListener('click',async event=>{
 const edit=event.target.closest('[data-edit]'),del=event.target.closest('[data-delete]');
 if(edit){const m=adminMovies.find(x=>Number(x.id)===Number(edit.dataset.edit));if(!m)return;
 byId('adminMovieId').value=m.id;byId('adminTitle').value=m.title;byId('adminYear').value=m.year;byId('adminRating').value=m.rating;byId('adminGenre').value=m.genre;byId('adminActors').value=m.actors;byId('adminIcon').value=m.icon||'🎬';byId('adminDescription').value=m.description;byId('adminPoster').value='';if(m.poster_url){byId('adminPosterPreview').src=m.poster_url;byId('adminPosterPreviewWrap').hidden=false;}else{byId('adminPosterPreviewWrap').hidden=true;}
 byId('adminFormTitle').textContent='Edit Movie';byId('adminSaveBtn').textContent='Save Changes';byId('adminCancelBtn').hidden=false;byId('adminTitle').focus();return;}
 if(del){const m=adminMovies.find(x=>Number(x.id)===Number(del.dataset.delete));if(!m)return;
 if(!confirm(`Delete "${m.title}"? Its associated reviews will also be deleted. This cannot be undone.`))return;
 try{const result=await adminApi('admin_delete_movie','POST',{id:Number(m.id)});notice(result.message);await refreshAdminMovies();}
 catch(e){notice(e.message,true);}
 }
});
byId('adminMovieForm').addEventListener('submit',async e=>{
 e.preventDefault();const id=byId('adminMovieId').value;
 const payload=new FormData();
 payload.append('title',byId('adminTitle').value.trim());payload.append('year',byId('adminYear').value);payload.append('rating',byId('adminRating').value);payload.append('genre',byId('adminGenre').value.trim());payload.append('actors',byId('adminActors').value.trim());payload.append('icon',byId('adminIcon').value.trim()||'🎬');payload.append('description',byId('adminDescription').value.trim());
 if(id)payload.append('id',id);const poster=byId('adminPoster').files[0];if(poster)payload.append('poster',poster);
 try{const result=await adminApi(id?'admin_update_movie':'admin_create_movie','POST',payload);notice(result.message);resetMovieForm();await refreshAdminMovies();}
 catch(err){notice(err.message,true);}
});
byId('adminCancelBtn').addEventListener('click',resetMovieForm);
(async function startAdmin(){
 try{const me=await adminApi('me');if(!me.user){notice('Please log in with your administrator account, then reopen this page.',true);return;}
 if(me.user.role!=='admin'){notice('Access denied. This account is not an administrator. Ask the site owner to grant admin role in the database.',true);return;}
 byId('adminWorkspace').hidden=false;notice(`Signed in as administrator: ${me.user.name}`);await refreshAdminMovies();
 }catch(e){notice(`${e.message} Check that Apache and MariaDB are running.`,true);}
})();
// ADMIN LOGOUT BUTTON
const adminLogoutBtn = document.getElementById('adminLogoutBtn');

if (adminLogoutBtn) {
    adminLogoutBtn.addEventListener('click', async function(e) {
        e.preventDefault();

        if (!confirm('Are you sure you want to log out?')) {
            return;
        }

        try {
            await adminApi('logout', 'POST', {});

            alert('You have successfully logged out.');

            window.location.href = 'login.html';

        } catch (error) {
            alert('Logout failed: ' + error.message);
        }
    });
}

byId('adminPoster').addEventListener('change',()=>{const f=byId('adminPoster').files[0];if(!f){byId('adminPosterPreviewWrap').hidden=true;return;}if(f.size>5*1024*1024){notice('Poster image must be 5 MB or smaller.',true);byId('adminPoster').value='';return;}const ok=['image/jpeg','image/png','image/webp'].includes(f.type);if(!ok){notice('Choose a JPG, PNG, or WebP image.',true);byId('adminPoster').value='';return;}byId('adminPosterPreview').src=URL.createObjectURL(f);byId('adminPosterPreviewWrap').hidden=false;});
byId('adminRemovePoster').addEventListener('click',()=>{byId('adminPoster').value='';byId('adminPosterPreviewWrap').hidden=true;});
