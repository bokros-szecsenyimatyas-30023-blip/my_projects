const container = document.getElementById("container");
const nextBtn = document.getElementById("next");
const prevBtn = document.getElementById("prev");
const pageInfo = document.getElementById("info");
const searchInput = document.getElementById("search");

const PER_PAGE = 6;
let currentPage = 1;
let totalCount = 0;
let cache = {};
let searchMode = false;
let allPokemon = [];

function showSpinner() {
  container.innerHTML = `
    <div style="grid-column: 1/-1; text-align: center; padding: 40px;">
      <div class="spinner"></div>
      <div style="color: #008f11; margin-top: 15px; font-size: 13px;">Betöltés...</div>
    </div>
  `;
}

async function createPokemonCard(pokemon) {
  const sprite = pokemon.sprites.other['official-artwork']?.front_default || pokemon.sprites.front_default || '';
  const types = pokemon.types.map(t => `<span class="type">${t.type.name}</span>`).join('');
  const abilities = pokemon.abilities.slice(0, 2).map(a => `<span class="ability">${a.ability.name}</span>`).join('');
  const height = (pokemon.height / 10).toFixed(1);
  const weight = (pokemon.weight / 10).toFixed(1);
  const hp = pokemon.stats.find(s => s.stat.name === 'hp').base_stat;

  let description = '';
  try {
    const speciesRes = await fetch(pokemon.species.url);
    const speciesData = await speciesRes.json();
    const flavorText = speciesData.flavor_text_entries.find(entry => entry.language.name === 'en');
    if (flavorText) {
      description = flavorText.flavor_text.replace(/\n|\f/g, ' ');
    }
  } catch (err) {
    description = 'No description available.';
  }

  return `
    <div class="card">
      <div class="card-left">
        <img src="${sprite}" alt="${pokemon.name}" loading="lazy">
      </div>
      <div class="card-right">
        <span class="num">#${String(pokemon.id).padStart(4, '0')}</span>
        <div class="name">${pokemon.name}</div>
        <div class="types">${types}</div>
        <div class="stats">
          <span class="stat">Height: ${height}m</span>
          <span class="stat">Weight: ${weight}kg</span>
          <span class="stat">HP: ${hp}</span>
        </div>
        <div class="abilities">${abilities}</div>
        <div class="description">${description}</div>
      </div>
    </div>
  `;
}

async function loadPage(page) {
  showSpinner();
  prevBtn.disabled = true;
  nextBtn.disabled = true;

  try {
    if (cache[page]) {
      await renderPage(cache[page], page);
      return;
    }

    const offset = (page - 1) * PER_PAGE;
    const res = await fetch(`https://pokeapi.co/api/v2/pokemon?limit=${PER_PAGE}&offset=${offset}`);
    const data = await res.json();
    totalCount = data.count;

    const details = await Promise.all(data.results.map(p => fetch(p.url).then(r => r.json())));

    cache[page] = details;
    await renderPage(details, page);

  } catch (err) {
    container.innerHTML = '<div style="grid-column: 1/-1; text-align: center; color: #ff4444;">Hiba történt a betöltés során</div>';
    console.error(err);
  }
}

async function renderPage(pokemons, page) {
  const maxPages = Math.ceil(totalCount / PER_PAGE);

  const cards = await Promise.all(pokemons.map(p => createPokemonCard(p)));
  container.innerHTML = cards.join('');
  
  pageInfo.textContent = `${(page - 1) * PER_PAGE + 1}–${Math.min(page * PER_PAGE, totalCount)} / ${totalCount}`;

  prevBtn.disabled = page === 1;
  nextBtn.disabled = page >= maxPages;
}

async function searchPokemon(query) {
  if (!query.trim()) {
    searchMode = false;
    loadPage(currentPage);
    return;
  }

  searchMode = true;
  showSpinner();

  try {
    const res = await fetch(`https://pokeapi.co/api/v2/pokemon/${query.toLowerCase()}`);
    if (res.ok) {
      const pokemon = await res.json();
      const card = await createPokemonCard(pokemon);
      container.innerHTML = card;
      pageInfo.textContent = 'Keresési eredmény';
      prevBtn.disabled = true;
      nextBtn.disabled = true;
    } else {
      container.innerHTML = '<div style="grid-column: 1/-1; text-align: center; color: #ff4444;">Nem található Pokémon ezzel a névvel</div>';
    }
  } catch (err) {
    container.innerHTML = '<div style="grid-column: 1/-1; text-align: center; color: #ff4444;">Hiba a keresés során</div>';
  }
}

nextBtn.addEventListener('click', () => {
  if (!searchMode) {
    currentPage++;
    loadPage(currentPage);
  }
});

prevBtn.addEventListener('click', () => {
  if (!searchMode) {
    currentPage--;
    loadPage(currentPage);
  }
});

searchInput.addEventListener('input', (e) => {
  const query = e.target.value;
  if (query.length > 2) {
    searchPokemon(query);
  } else if (query.length === 0) {
    searchMode = false;
    loadPage(currentPage);
  }
});

loadPage(1);