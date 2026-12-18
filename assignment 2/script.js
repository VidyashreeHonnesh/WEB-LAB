/**
 * Apex Arena 2026 - Frontend Logic & jQuery Interactions (script.js)
 *
 * Single source of truth for game configuration, landing page rendering,
 * dynamic squad roster management, live fee calculation, client-side validation,
 * and AJAX submission to api/register.php.
 */

/* ==========================================================================
   1. Central Configuration
   ========================================================================== */

/**
 * Backend API endpoint.
 * Keep as 'api/register.php' for same-origin hosting (local PHP or Vercel PHP),
 * or set to an external PHP host URL (e.g. 'https://your-php-host.com/api/register.php').
 */
const API_ENDPOINT = 'api/register.php';

/**
 * Central game configuration shared by index.html and register.html.
 * Modifying values here updates both the landing page cards and registration logic.
 */
const GAMES_CONFIG = {
  Valorant: {
    name: 'Valorant',
    shortCode: 'VAL',
    genre: '5v5 Tactical FPS',
    description: 'Precision tactical shooter featuring agent abilities, coordinated site executes, and bracket play.',
    modes: ['Squad'],
    teamSize: 5,
    fee: 500,
    feeType: 'team' // 'team' | 'player'
  },
  BGMI: {
    name: 'BGMI',
    shortCode: 'BGMI',
    genre: 'Battle Royale',
    description: 'High-stakes mobile battle royale survival across custom tournament lobbies and placement points.',
    modes: ['Squad'],
    teamSize: 4,
    fee: 400,
    feeType: 'team'
  },
  Chess: {
    name: 'Chess',
    shortCode: 'CHS',
    genre: '1v1 Strategy',
    description: 'Classic competitive rapid chess matches testing calculation, openings, and endgame composure.',
    modes: ['Solo'],
    teamSize: 1,
    fee: 100,
    feeType: 'player'
  },
  CS2: {
    name: 'Counter-Strike 2 (CS2)',
    shortCode: 'CS2',
    genre: '5v5 Tactical FPS',
    description: 'Iconic competitive 5v5 bomb-defusal action on classic maps with structured overtime rules.',
    modes: ['Squad'],
    teamSize: 5,
    fee: 500,
    feeType: 'team'
  }
};

let isSubmitting = false;

/* ==========================================================================
   2. Utility Helpers
   ========================================================================== */

/**
 * Escapes HTML special characters to prevent XSS when inserting user data.
 */
function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Formats an integer amount in Indian Rupees.
 */
function formatInr(amount) {
  return '₹' + Number(amount).toLocaleString('en-IN');
}

/**
 * Formats the fee label (e.g. "₹500/team" or "₹100/player").
 */
function formatFeeRate(gameConfig) {
  return formatInr(gameConfig.fee) + '/' + gameConfig.feeType;
}

/**
 * Checks whether a string is empty or contains only whitespace.
 */
function isBlank(value) {
  return !value || $.trim(value).length === 0;
}

/* ==========================================================================
   3. Shared Navigation
   ========================================================================== */

function initializeNavigation() {
  const $toggle = $('#nav-toggle');
  const $links = $('#nav-links');

  if ($toggle.length === 0) return;

  $toggle.on('click', function () {
    const isOpen = $links.toggleClass('is-open').hasClass('is-open');
    $toggle.attr('aria-expanded', isOpen ? 'true' : 'false');
  });
}

/* ==========================================================================
   4. Landing Page (index.html)
   ========================================================================== */

/**
 * Renders the four featured game cards from GAMES_CONFIG so they always
 * stay in sync with the registration form and fee calculator.
 */
function renderLandingGameCards() {
  const $grid = $('#featured-games-grid');
  if ($grid.length === 0) return;

  const cardsHtml = Object.keys(GAMES_CONFIG).map(function (key) {
    const game = GAMES_CONFIG[key];
    const modeLabel = game.modes.join(' / ');
    const teamSizeLabel = game.teamSize === 1 ? '1 player' : game.teamSize + ' players';
    const registerUrl = 'register.html?game=' + encodeURIComponent(key);

    return `
      <article class="game-card">
        <div>
          <div class="game-card-header">
            <div class="game-icon" aria-hidden="true">${escapeHtml(game.shortCode)}</div>
            <div>
              <h3 class="game-title">${escapeHtml(game.name)}</h3>
              <span class="game-genre">${escapeHtml(game.genre)}</span>
            </div>
          </div>
          <p class="game-description">${escapeHtml(game.description)}</p>
        </div>

        <div>
          <div class="game-specs">
            <div class="game-spec-row">
              <span class="game-spec-label">Mode</span>
              <span class="game-spec-value">${escapeHtml(modeLabel)}</span>
            </div>
            <div class="game-spec-row">
              <span class="game-spec-label">Team Size</span>
              <span class="game-spec-value">${escapeHtml(teamSizeLabel)}</span>
            </div>
            <div class="game-spec-row">
              <span class="game-spec-label">Entry Fee</span>
              <span class="game-spec-value">${escapeHtml(formatFeeRate(game))}</span>
            </div>
          </div>
          <a href="${registerUrl}" class="btn btn-primary btn-block">
            Register for ${escapeHtml(key)}
          </a>
        </div>
      </article>
    `;
  }).join('');

  $grid.html(cardsHtml);
}

/* ==========================================================================
   5. Registration Page Initialization & URL Handling
   ========================================================================== */

/**
 * Reads the ?game= query parameter from the URL.
 */
function getGameFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const rawGame = params.get('game');
  if (!rawGame) return null;

  // Match case-insensitively against GAMES_CONFIG keys
  const matchedKey = Object.keys(GAMES_CONFIG).find(function (key) {
    return key.toLowerCase() === rawGame.trim().toLowerCase();
  });

  return {
    raw: rawGame.trim(),
    matchedKey: matchedKey || null
  };
}

/**
 * Populates the game dropdown from GAMES_CONFIG and applies any URL selection.
 */
function initializeGameDropdown() {
  const $select = $('#game-select');
  if ($select.length === 0) return;

  Object.keys(GAMES_CONFIG).forEach(function (key) {
    const game = GAMES_CONFIG[key];
    $select.append(
      $('<option>', {
        value: key,
        text: game.name + ' (' + game.modes.join('/') + ' - ' + formatFeeRate(game) + ')'
      })
    );
  });

  const urlGame = getGameFromUrl();
  const $urlAlert = $('#url-game-alert');

  if (urlGame) {
    if (urlGame.matchedKey) {
      $select.val(urlGame.matchedKey);
      $urlAlert
        .removeClass('hidden alert-warning alert-danger')
        .addClass('alert-info')
        .text('Selected Game: ' + GAMES_CONFIG[urlGame.matchedKey].name + '. Complete the details below to register.');
    } else {
      $urlAlert
        .removeClass('hidden alert-info alert-danger')
        .addClass('alert-warning')
        .text('The game "' + urlGame.raw + '" from the link is not available. Please select a valid game from the dropdown below.');
    }
  }
}

/* ==========================================================================
   6. Mode & Section Visibility Management
   ========================================================================== */

/**
 * Updates which registration modes (Solo / Squad) are enabled for the selected game.
 */
function updateAvailableModes(gameKey) {
  const $soloRadio = $('#mode-solo');
  const $squadRadio = $('#mode-squad');
  const game = GAMES_CONFIG[gameKey];

  if (!game) {
    $soloRadio.prop('disabled', true).prop('checked', false);
    $squadRadio.prop('disabled', true).prop('checked', false);
    toggleTeamAndRosterSections(null);
    return;
  }

  const supportsSolo = game.modes.includes('Solo');
  const supportsSquad = game.modes.includes('Squad');

  $soloRadio.prop('disabled', !supportsSolo);
  $squadRadio.prop('disabled', !supportsSquad);

  const currentMode = $('input[name="mode"]:checked').val();

  // Auto-select a valid mode if current selection is missing or unsupported
  if (!currentMode || !game.modes.includes(currentMode)) {
    if (supportsSquad && !supportsSolo) {
      $squadRadio.prop('checked', true);
    } else if (supportsSolo && !supportsSquad) {
      $soloRadio.prop('checked', true);
    } else if (supportsSolo) {
      $soloRadio.prop('checked', true);
    }
  }

  handleModeChange();
}

/**
 * Handles switching between Solo and Squad registration modes.
 */
function handleModeChange() {
  const selectedMode = $('input[name="mode"]:checked').val() || null;
  toggleTeamAndRosterSections(selectedMode);
  enforceRosterLimits();
  updateFeeSummary();
}

/**
 * Shows or hides Team Details and Dynamic Squad Roster based on mode.
 */
function toggleTeamAndRosterSections(mode) {
  const $teamSection = $('#team-details-section');
  const $rosterSection = $('#squad-roster-section');

  if (mode === 'Squad') {
    $teamSection.removeClass('hidden');
    $rosterSection.removeClass('hidden');
  } else {
    $teamSection.addClass('hidden');
    $rosterSection.addClass('hidden');
  }
}

/**
 * Syncs Captain Details into the Team Details display and Player 1 roster card.
 */
function syncCaptainToTeamAndRoster() {
  const name = $('#captain-name').val().trim();
  const ign = $('#captain-ign').val().trim();
  const rank = $('#captain-rank').val().trim();

  const teamCaptainLabel = name && ign ? name + ' (' + ign + ')' : (name || ign || '');
  $('#team-captain-display').val(teamCaptainLabel);

  $('#roster-captain-name').val(name);
  $('#roster-captain-ign').val(ign);
  $('#roster-captain-rank').val(rank);
}

/* ==========================================================================
   7. Dynamic Squad Roster Management (jQuery)
   ========================================================================== */

/**
 * Adds an additional player card to the squad roster up to the game's limit.
 */
function addSquadPlayer() {
  const gameKey = $('#game-select').val();
  const game = GAMES_CONFIG[gameKey];
  if (!game) return;

  const currentTotalPlayers = 1 + $('#additional-players-list .additional-player-card').length;
  if (currentTotalPlayers >= game.teamSize) {
    showFieldError('roster', 'Maximum team size of ' + game.teamSize + ' players reached for ' + game.name + '.');
    return;
  }

  const nextNumber = currentTotalPlayers + 1;
  const playerCardHtml = `
    <div class="roster-player-card additional-player-card">
      <div class="roster-player-top">
        <span class="player-badge">Player ${nextNumber}</span>
        <button type="button" class="btn btn-danger-outline remove-player-btn">Remove</button>
      </div>
      <div class="roster-fields-grid">
        <div>
          <label>Full Name <span class="required-star">*</span></label>
          <input type="text" class="form-control player-name-input" placeholder="Full Name">
          <span class="field-error player-name-error"></span>
        </div>
        <div>
          <label>In-Game Name (IGN) <span class="required-star">*</span></label>
          <input type="text" class="form-control player-ign-input" placeholder="In-Game Name">
          <span class="field-error player-ign-error"></span>
        </div>
        <div>
          <label>Rank / Role <span class="required-star">*</span></label>
          <input type="text" class="form-control player-rank-input" placeholder="Rank or Role">
          <span class="field-error player-rank-error"></span>
        </div>
      </div>
    </div>
  `;

  $('#additional-players-list').append(playerCardHtml);
  showFieldError('roster', '');
  enforceRosterLimits();
  updateFeeSummary();
}

/**
 * Removes an additional player card and updates roster numbers and fee summary.
 */
function removeSquadPlayer($card) {
  $card.remove();
  renumberAdditionalPlayers();
  enforceRosterLimits();
  updateFeeSummary();
}

/**
 * Updates "Player 2", "Player 3", etc. labels after a removal.
 */
function renumberAdditionalPlayers() {
  $('#additional-players-list .additional-player-card').each(function (index) {
    $(this).find('.player-badge').text('Player ' + (index + 2));
  });
}

/**
 * Enforces team-size limits, updates remaining slot badges, and displays a
 * warning if switching games leaves too many players in the roster.
 */
function enforceRosterLimits() {
  const gameKey = $('#game-select').val();
  const game = GAMES_CONFIG[gameKey];
  const mode = $('input[name="mode"]:checked').val();
  const $badge = $('#roster-slots-badge');
  const $warning = $('#roster-limit-warning');
  const $addBtn = $('#add-player-btn');

  if (!game || mode !== 'Squad') {
    $warning.addClass('hidden').text('');
    return;
  }

  const additionalCount = $('#additional-players-list .additional-player-card').length;
  const totalPlayers = 1 + additionalCount;
  const maxPlayers = game.teamSize;
  const remainingSlots = maxPlayers - totalPlayers;

  if (remainingSlots > 0) {
    $badge.text(totalPlayers + ' / ' + maxPlayers + ' Players (' + remainingSlots + ' slot' + (remainingSlots > 1 ? 's' : '') + ' remaining)');
    $addBtn.prop('disabled', false);
    $warning.addClass('hidden').text('');
  } else if (remainingSlots === 0) {
    $badge.text(totalPlayers + ' / ' + maxPlayers + ' Players (Roster Full)');
    $addBtn.prop('disabled', true);
    $warning.addClass('hidden').text('');
  } else {
    const excess = Math.abs(remainingSlots);
    $badge.text(totalPlayers + ' / ' + maxPlayers + ' Players (Exceeds Limit)');
    $addBtn.prop('disabled', true);
    $warning
      .removeClass('hidden')
      .text('Your current roster has ' + totalPlayers + ' players, but ' + game.name + ' allows a maximum of ' + maxPlayers + '. Please remove ' + excess + ' player' + (excess > 1 ? 's' : '') + ' before submitting.');
  }
}

/* ==========================================================================
   8. Live Entry Fee Summary
   ========================================================================== */

/**
 * Calculates and updates the Entry Fee Summary panel in real time.
 */
function updateFeeSummary() {
  const gameKey = $('#game-select').val();
  const game = GAMES_CONFIG[gameKey];
  const mode = $('input[name="mode"]:checked').val() || '--';

  if (!game) {
    $('#summary-game').text('Not Selected');
    $('#summary-mode').text('--');
    $('#summary-players').text('0');
    $('#summary-rate').text('₹0');
    $('#summary-total').text('₹0');
    return;
  }

  let playerCount = 1;
  if (mode === 'Squad') {
    playerCount = 1 + $('#additional-players-list .additional-player-card').length;
  }

  const totalFee = game.feeType === 'team' ? game.fee : game.fee * playerCount;

  $('#summary-game').text(game.name);
  $('#summary-mode').text(mode);
  $('#summary-players').text(String(playerCount));
  $('#summary-rate').text(formatFeeRate(game));
  $('#summary-total').text(formatInr(totalFee));
}

/* ==========================================================================
   9. Form Validation
   ========================================================================== */

function clearValidationMessages() {
  $('.field-error').text('');
  $('.form-control').removeClass('is-invalid');
  $('#form-error-banner').addClass('hidden').text('');
}

function showFieldError(fieldId, message, $inputElement) {
  if (fieldId) {
    $('#error-' + fieldId).text(message);
  }
  if ($inputElement && $inputElement.length) {
    if (message) {
      $inputElement.addClass('is-invalid');
    } else {
      $inputElement.removeClass('is-invalid');
    }
  }
}

/**
 * Validates all registration form fields using jQuery.
 * Returns true if valid, false otherwise.
 */
function validateRegistrationForm() {
  clearValidationMessages();
  let isValid = true;
  const errors = [];

  const gameKey = $('#game-select').val();
  const game = GAMES_CONFIG[gameKey];
  const mode = $('input[name="mode"]:checked').val();

  // 1. Validate Game
  if (!game) {
    showFieldError('game', 'Please select a valid tournament game.', $('#game-select'));
    errors.push('Select a tournament game.');
    isValid = false;
  }

  // 2. Validate Mode
  if (!mode || (game && !game.modes.includes(mode))) {
    showFieldError('mode', 'Please select a supported registration mode for this game.');
    errors.push('Select a supported registration mode.');
    isValid = false;
  }

  // 3. Validate Captain Details
  const $capName = $('#captain-name');
  const $capIgn = $('#captain-ign');
  const $capRank = $('#captain-rank');
  const $capEmail = $('#captain-email');
  const $capPhone = $('#captain-phone');

  if (isBlank($capName.val())) {
    showFieldError('captainName', 'Captain full name is required.', $capName);
    isValid = false;
  }

  if (isBlank($capIgn.val())) {
    showFieldError('captainIgn', 'Captain In-Game Name (IGN) is required.', $capIgn);
    isValid = false;
  }

  if (isBlank($capRank.val())) {
    showFieldError('captainRank', 'Current rank/tier or role is required.', $capRank);
    isValid = false;
  }

  const emailVal = $.trim($capEmail.val());
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (isBlank(emailVal) || !emailRegex.test(emailVal)) {
    showFieldError('captainEmail', 'Please enter a valid email address.', $capEmail);
    isValid = false;
  }

  const phoneVal = $.trim($capPhone.val());
  const phoneRegex = /^\d{10}$/;
  if (!phoneRegex.test(phoneVal)) {
    showFieldError('captainPhone', 'Phone number must contain exactly 10 digits.', $capPhone);
    isValid = false;
  }

  // 4. Validate Squad Fields & Roster
  if (mode === 'Squad' && game) {
    const $teamName = $('#team-name');
    if (isBlank($teamName.val())) {
      showFieldError('teamName', 'Team name is required for squad registration.', $teamName);
      isValid = false;
    }

    const $additionalCards = $('#additional-players-list .additional-player-card');
    const totalPlayers = 1 + $additionalCards.length;

    if (totalPlayers > game.teamSize) {
      showFieldError('roster', 'Roster exceeds the maximum of ' + game.teamSize + ' players for ' + game.name + '. Please remove extra players.');
      isValid = false;
    } else if (totalPlayers < game.teamSize) {
      const needed = game.teamSize - totalPlayers;
      showFieldError('roster', game.name + ' requires ' + game.teamSize + ' players. Please add ' + needed + ' more player' + (needed > 1 ? 's' : '') + '.');
      isValid = false;
    }

    $additionalCards.each(function () {
      const $card = $(this);
      const $pName = $card.find('.player-name-input');
      const $pIgn = $card.find('.player-ign-input');
      const $pRank = $card.find('.player-rank-input');

      if (isBlank($pName.val())) {
        $pName.addClass('is-invalid');
        $card.find('.player-name-error').text('Full name is required.');
        isValid = false;
      }
      if (isBlank($pIgn.val())) {
        $pIgn.addClass('is-invalid');
        $card.find('.player-ign-error').text('IGN is required.');
        isValid = false;
      }
      if (isBlank($pRank.val())) {
        $pRank.addClass('is-invalid');
        $card.find('.player-rank-error').text('Rank/role is required.');
        isValid = false;
      }
    });
  }

  if (!isValid) {
    const bannerMsg = errors.length > 0
      ? errors[0]
      : 'Please fix the highlighted errors before submitting your registration.';
    $('#form-error-banner').removeClass('hidden').text(bannerMsg);
  }

  return isValid;
}

/* ==========================================================================
   10. Submission & Official Pass Rendering
   ========================================================================== */

function setSubmittingState(submitting) {
  isSubmitting = submitting;
  const $btn = $('#submit-btn');
  $btn.prop('disabled', submitting);
  $btn.text(submitting ? 'Processing Registration...' : 'Submit Registration');
}

/**
 * Collects sanitized form data as a structured payload for POST submission.
 */
function buildRegistrationPayload() {
  const mode = $('input[name="mode"]:checked').val();
  const players = [
    {
      fullName: $.trim($('#captain-name').val()),
      ign: $.trim($('#captain-ign').val()),
      rank: $.trim($('#captain-rank').val())
    }
  ];

  if (mode === 'Squad') {
    $('#additional-players-list .additional-player-card').each(function () {
      players.push({
        fullName: $.trim($(this).find('.player-name-input').val()),
        ign: $.trim($(this).find('.player-ign-input').val()),
        rank: $.trim($(this).find('.player-rank-input').val())
      });
    });
  }

  return {
    game: $('#game-select').val(),
    mode: mode,
    teamName: mode === 'Squad' ? $.trim($('#team-name').val()) : '',
    captainName: $.trim($('#captain-name').val()),
    captainIgn: $.trim($('#captain-ign').val()),
    captainRank: $.trim($('#captain-rank').val()),
    captainEmail: $.trim($('#captain-email').val()),
    captainPhone: $.trim($('#captain-phone').val()),
    players: players
  };
}

/**
 * Handles form submission via AJAX POST to api/register.php.
 */
function handleFormSubmit(event) {
  event.preventDefault();

  if (isSubmitting) {
    return;
  }

  if (!validateRegistrationForm()) {
    return;
  }

  const payload = buildRegistrationPayload();
  setSubmittingState(true);

  $.ajax({
    url: API_ENDPOINT,
    method: 'POST',
    contentType: 'application/json; charset=UTF-8',
    dataType: 'json',
    data: JSON.stringify(payload)
  })
    .done(function (response) {
      if (response && response.success && response.registration) {
        renderOfficialPass(response.registration);
      } else {
        const msg = (response && response.message) ? response.message : 'Registration could not be confirmed by the server.';
        $('#form-error-banner').removeClass('hidden').text(msg);
      }
    })
    .fail(function (xhr) {
      let msg = 'Unable to complete registration. Please check your connection and try again.';
      if (xhr.responseJSON && xhr.responseJSON.message) {
        msg = xhr.responseJSON.message;
      }
      $('#form-error-banner').removeClass('hidden').text(msg);
    })
    .always(function () {
      setSubmittingState(false);
    });
}

/**
 * Renders the Official Tournament Registration Pass using server-verified data.
 */
function renderOfficialPass(reg) {
  $('#pass-game-mode').text(reg.gameName + ' • ' + reg.mode + ' Registration');
  $('#pass-team-id').text(reg.registrationId);
  $('#pass-footer-id').text(reg.registrationId);
  $('#pass-timestamp').text(reg.timestamp);

  const summaryItems = [];
  if (reg.mode === 'Squad' && reg.teamName) {
    summaryItems.push({ label: 'Team Name', value: reg.teamName });
  }
  summaryItems.push(
    { label: 'Captain Full Name', value: reg.captainName },
    { label: 'Captain IGN', value: reg.captainIgn },
    { label: 'Captain Email', value: reg.captainEmail },
    { label: 'Captain Phone', value: reg.captainPhone },
    { label: 'Game Title', value: reg.gameName },
    { label: 'Registration Mode', value: reg.mode },
    { label: 'Total Players', value: String(reg.totalPlayers) },
    { label: 'Fee Breakdown', value: reg.feeBreakdown },
    { label: 'Total Amount', value: formatInr(reg.totalFee) }
  );

  const summaryHtml = summaryItems.map(function (item) {
    return `
      <div class="pass-detail-box">
        <span class="pass-detail-label">${escapeHtml(item.label)}</span>
        <span class="pass-detail-value">${escapeHtml(item.value)}</span>
      </div>
    `;
  }).join('');

  $('#pass-summary-grid').html(summaryHtml);

  const rosterHtml = (reg.players || []).map(function (player, idx) {
    const roleTag = idx === 0 ? ' (Captain)' : '';
    return `
      <tr>
        <td>Player ${idx + 1}${roleTag}</td>
        <td>${escapeHtml(player.fullName)}</td>
        <td>${escapeHtml(player.ign)}</td>
        <td>${escapeHtml(player.rank)}</td>
      </tr>
    `;
  }).join('');

  $('#pass-roster-tbody').html(rosterHtml);

  // Switch from registration form to official pass view
  $('#url-game-alert').addClass('hidden');
  $('#registration-form-section').addClass('hidden');
  $('#registration-pass-section').removeClass('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ==========================================================================
   11. Bootstrap on DOM Ready
   ========================================================================== */

$(document).ready(function () {
  initializeNavigation();
  renderLandingGameCards();

  // Registration page initialization (runs only if #registration-form exists)
  if ($('#registration-form').length > 0) {
    initializeGameDropdown();

    // Apply initial game state if pre-selected via URL
    const initialGame = $('#game-select').val();
    updateAvailableModes(initialGame);
    syncCaptainToTeamAndRoster();
    updateFeeSummary();

    // Event bindings
    $('#game-select').on('change', function () {
      updateAvailableModes($(this).val());
    });

    $('input[name="mode"]').on('change', handleModeChange);

    $('#captain-name, #captain-ign, #captain-rank').on('input', syncCaptainToTeamAndRoster);

    $('#add-player-btn').on('click', addSquadPlayer);

    $('#additional-players-list').on('click', '.remove-player-btn', function () {
      removeSquadPlayer($(this).closest('.additional-player-card'));
    });

    $('#registration-form').on('submit', handleFormSubmit);

    $('#print-pass-btn').on('click', function () {
      window.print();
    });
  }
});
