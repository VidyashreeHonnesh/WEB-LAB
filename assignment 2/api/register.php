<?php
/**
 * Apex Arena 2026 - Server-Side Registration Processor (api/register.php)
 *
 * Accepts POST requests, validates & sanitizes registration data,
 * calculates entry fees server-side, generates a unique Team/Registration ID,
 * records timestamp, and returns JSON for the Official Registration Pass.
 */

declare(strict_types=1);

// Set timezone for official tournament timestamps
date_default_timezone_set('Asia/Kolkata');

// CORS & JSON headers (supports both same-origin and cross-origin PHP hosting)
header('Content-Type: application/json; charset=UTF-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, X-Requested-With');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    sendJsonResponse(405, false, 'Method not allowed. Please submit registration via POST.');
}

/**
 * Authoritative server-side game configuration.
 * Never trust fees or team limits submitted by the client.
 */
$GAMES_CONFIG = [
    'Valorant' => [
        'name' => 'Valorant',
        'modes' => ['Squad'],
        'teamSize' => 5,
        'fee' => 500,
        'feeType' => 'team',
    ],
    'BGMI' => [
        'name' => 'BGMI',
        'modes' => ['Squad'],
        'teamSize' => 4,
        'fee' => 400,
        'feeType' => 'team',
    ],
    'Chess' => [
        'name' => 'Chess',
        'modes' => ['Solo'],
        'teamSize' => 1,
        'fee' => 100,
        'feeType' => 'player',
    ],
    'CS2' => [
        'name' => 'Counter-Strike 2 (CS2)',
        'modes' => ['Squad'],
        'teamSize' => 5,
        'fee' => 500,
        'feeType' => 'team',
    ],
];

// Read JSON body or fallback to standard $_POST form data
$rawInput = file_get_contents('php://input');
$data = json_decode($rawInput ?: '', true);
if (!is_array($data)) {
    $data = $_POST;
}

if (!is_array($data) || empty($data)) {
    sendJsonResponse(400, false, 'Invalid or empty registration payload.');
}

// Sanitize scalar inputs
$gameKey      = sanitizeText($data['game'] ?? '');
$mode         = sanitizeText($data['mode'] ?? '');
$teamName     = sanitizeText($data['teamName'] ?? '');
$captainName  = sanitizeText($data['captainName'] ?? '');
$captainIgn   = sanitizeText($data['captainIgn'] ?? '');
$captainRank  = sanitizeText($data['captainRank'] ?? '');
$captainEmail = trim((string)($data['captainEmail'] ?? ''));
$captainPhone = trim((string)($data['captainPhone'] ?? ''));

$errors = [];

// 1. Validate Game & Mode
if (!isset($GAMES_CONFIG[$gameKey])) {
    $errors['game'] = 'Selected game is not valid.';
} else {
    $gameConfig = $GAMES_CONFIG[$gameKey];
    if (!in_array($mode, $gameConfig['modes'], true)) {
        $errors['mode'] = 'Selected registration mode is not supported for ' . $gameConfig['name'] . '.';
    }
}

// 2. Validate Captain Details
if ($captainName === '') {
    $errors['captainName'] = 'Captain full name is required.';
}
if ($captainIgn === '') {
    $errors['captainIgn'] = 'Captain In-Game Name (IGN) is required.';
}
if ($captainRank === '') {
    $errors['captainRank'] = 'Captain rank or role is required.';
}
if (!filter_var($captainEmail, FILTER_VALIDATE_EMAIL)) {
    $errors['captainEmail'] = 'Please provide a valid email address.';
}
if (!preg_match('/^\d{10}$/', $captainPhone)) {
    $errors['captainPhone'] = 'Phone number must be exactly 10 digits.';
}

// 3. Validate Team Name for Squad
if ($mode === 'Squad' && $teamName === '') {
    $errors['teamName'] = 'Team name is required for squad registration.';
}

// 4. Validate Players Roster
$rawPlayers = $data['players'] ?? [];
if (!is_array($rawPlayers)) {
    $rawPlayers = [];
}

$sanitizedPlayers = [];
foreach ($rawPlayers as $index => $player) {
    if (!is_array($player)) {
        continue;
    }
    $pName = sanitizeText($player['fullName'] ?? '');
    $pIgn  = sanitizeText($player['ign'] ?? '');
    $pRank = sanitizeText($player['rank'] ?? '');

    if ($pName === '' || $pIgn === '' || $pRank === '') {
        $errors['roster'] = 'Every player on the roster must have a full name, IGN, and rank/role.';
        break;
    }

    $sanitizedPlayers[] = [
        'fullName' => $pName,
        'ign' => $pIgn,
        'rank' => $pRank,
    ];
}

// Ensure Player 1 matches the captain details
if (empty($sanitizedPlayers)) {
    $sanitizedPlayers[] = [
        'fullName' => $captainName,
        'ign' => $captainIgn,
        'rank' => $captainRank,
    ];
}

if (isset($gameConfig) && empty($errors['mode'])) {
    $playerCount = count($sanitizedPlayers);
    if ($mode === 'Solo' && $playerCount !== 1) {
        $errors['roster'] = 'Solo registration must contain exactly 1 participant.';
    } elseif ($mode === 'Squad' && $playerCount !== $gameConfig['teamSize']) {
        $errors['roster'] = $gameConfig['name'] . ' squad registration requires exactly ' . $gameConfig['teamSize'] . ' players.';
    }
}

if (!empty($errors)) {
    $firstError = reset($errors);
    sendJsonResponse(422, false, (string)$firstError, ['errors' => $errors]);
}

// 5. Server-Side Fee Calculation
$totalPlayers = count($sanitizedPlayers);
$totalFee = $gameConfig['feeType'] === 'team'
    ? $gameConfig['fee']
    : $gameConfig['fee'] * $totalPlayers;

$feeBreakdown = $gameConfig['feeType'] === 'team'
    ? '₹' . number_format($gameConfig['fee']) . ' per team'
    : '₹' . number_format($gameConfig['fee']) . ' × ' . $totalPlayers . ' player(s)';

// 6. Storage Resolution & Unique ID Generation
[$storagePath, $storageMode] = resolveStoragePath();
$existingRecords = loadRegistrations($storagePath);
$registrationId = generateUniqueRegistrationId($existingRecords);
$timestamp = date('d M Y, h:i:s A T');

$record = [
    'registrationId' => $registrationId,
    'gameKey'        => $gameKey,
    'gameName'       => $gameConfig['name'],
    'mode'           => $mode,
    'teamName'       => $mode === 'Squad' ? $teamName : '',
    'captainName'    => $captainName,
    'captainIgn'     => $captainIgn,
    'captainRank'    => $captainRank,
    'captainEmail'   => $captainEmail,
    'captainPhone'   => $captainPhone,
    'totalPlayers'   => $totalPlayers,
    'feeBreakdown'   => $feeBreakdown,
    'totalFee'       => $totalFee,
    'players'        => $sanitizedPlayers,
    'timestamp'      => $timestamp,
    'storageMode'    => $storageMode,
];

$saved = saveRegistration($storagePath, $existingRecords, $record);
if (!$saved) {
    sendJsonResponse(500, false, 'Unable to record registration at this time. Please try again.');
}

sendJsonResponse(201, true, 'Registration confirmed.', [
    'registration' => $record,
]);

/* ==========================================================================
   Helper Functions
   ========================================================================== */

function sanitizeText($value): string
{
    return trim(strip_tags((string)$value));
}

function sendJsonResponse(int $statusCode, bool $success, string $message, array $extra = []): void
{
    http_response_code($statusCode);
    echo json_encode(array_merge([
        'success' => $success,
        'message' => $message,
    ], $extra), JSON_UNESCAPED_UNICODE);
    exit;
}

/**
 * Determines whether local persistent JSON storage is writable; otherwise
 * falls back to temporary directory (e.g. on read-only serverless hosts).
 */
function resolveStoragePath(): array
{
    $persistentDir = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'data';
    if (!is_dir($persistentDir)) {
        @mkdir($persistentDir, 0755, true);
    }

    if (is_dir($persistentDir) && is_writable($persistentDir)) {
        return [$persistentDir . DIRECTORY_SEPARATOR . 'registrations.json', 'persistent_json'];
    }

    return [sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'apex_arena_2026_registrations.json', 'ephemeral_tmp'];
}

function loadRegistrations(string $path): array
{
    if (!file_exists($path)) {
        return [];
    }
    $content = @file_get_contents($path);
    $decoded = json_decode($content ?: '[]', true);
    return is_array($decoded) ? $decoded : [];
}

function generateUniqueRegistrationId(array $existingRecords): string
{
    $existingIds = array_column($existingRecords, 'registrationId');
    for ($attempt = 0; $attempt < 50; $attempt++) {
        $candidate = 'ESP-2026-' . random_int(1000, 9999);
        if (!in_array($candidate, $existingIds, true)) {
            return $candidate;
        }
    }

    // Fallback with 5-digit suffix if 4-digit space is saturated
    return 'ESP-2026-' . random_int(10000, 99999);
}

function saveRegistration(string $path, array $existingRecords, array $newRecord): bool
{
    $existingRecords[] = $newRecord;
    $json = json_encode($existingRecords, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
    if ($json === false) {
        return false;
    }

    return @file_put_contents($path, $json, LOCK_EX) !== false;
}
