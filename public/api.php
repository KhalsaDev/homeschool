<?php
/**
 * Ravi's School Days: the small save/load endpoint.
 *
 * One JSON document per school day, kept in data/days/. Every request is a POST with a JSON body that carries a code.
 *   family code  -> check, list, save
 *   papá's code  -> the same, plus delete
 *   reader code  -> check and list only (optional; for reading her results without being able to change anything)
 *
 * The two codes and the saved work live in a folder called "homeschool-private", placed anywhere ABOVE this file's folder
 * (best: next to public_html, so it is outside the website). It holds config.php and, once she has worked, days/.
 * Nothing in the repository ever writes there, so a deploy that replaces the whole site folder cannot touch her work.
 * Without that folder, config.php and data/days/ beside this file are used instead.
 */
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex');

const MAX_BODY = 400000;
const GUARD = "<?php exit; ?>\n";   // first line of every saved file: asked for directly, it prints nothing

function out(int $status, array $body): void
{
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function validId($id): bool
{
    return is_string($id) && preg_match('/^w\d{4}-\d{2}-\d{2}_(mon|tue|wed|thu|fri|sat|sun)$/', $id) === 1;
}
function docFile(string $dir, string $id): string
{
    return $dir . '/' . $id . '.json.php';
}
function parseDoc(string $text): ?object
{
    $nl = strpos($text, "\n");
    $doc = json_decode($nl === false ? $text : substr($text, $nl + 1));
    return is_object($doc) ? $doc : null;
}
function stamp(?object $doc): float
{
    return $doc !== null && isset($doc->updated) && is_numeric($doc->updated) ? (float) $doc->updated : 0.0;
}

function privateDir(): ?string
{
    $dir = __DIR__;
    for ($i = 0; $i < 6; $i++) {
        $up = dirname($dir);
        if ($up === $dir) break;
        $dir = $up;
        if (@is_file($dir . '/homeschool-private/config.php')) return $dir . '/homeschool-private';
    }
    return null;
}

$private = privateDir();
$cfgFile = $private !== null ? $private . '/config.php' : __DIR__ . '/config.php';
if (!is_file($cfgFile)) out(503, ['ok' => false, 'error' => 'not_configured']);
$cfg = require $cfgFile;
if (!is_array($cfg) || empty($cfg['family']) || empty($cfg['papa'])) out(503, ['ok' => false, 'error' => 'not_configured']);
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') out(405, ['ok' => false, 'error' => 'post_only']);

$raw = file_get_contents('php://input', false, null, 0, MAX_BODY + 1);
if ($raw === false || strlen($raw) > MAX_BODY) out(413, ['ok' => false, 'error' => 'too_big']);
$in = json_decode($raw);   // objects, not arrays: an empty {} must stay {} when it is written back
if (!is_object($in)) out(400, ['ok' => false, 'error' => 'bad_json']);

$code = isset($in->code) && is_string($in->code) ? $in->code : '';
$role = '';
if ($code !== '' && hash_equals((string) $cfg['papa'], $code)) $role = 'papa';
elseif ($code !== '' && hash_equals((string) $cfg['family'], $code)) $role = 'kid';
elseif ($code !== '' && !empty($cfg['reader']) && is_string($cfg['reader']) && strlen($cfg['reader']) >= 16 && hash_equals($cfg['reader'], $code)) $role = 'reader';
if ($role === '') {
    usleep(900000);   // slows down guessing
    out(401, ['ok' => false, 'error' => 'bad_code']);
}

$dir = isset($cfg['data_dir']) && is_string($cfg['data_dir']) && $cfg['data_dir'] !== '' ? rtrim($cfg['data_dir'], '/') : ($private !== null ? $private . '/days' : __DIR__ . '/data/days');
if (!is_dir($dir) && !@mkdir($dir, 0755, true) && !is_dir($dir)) out(500, ['ok' => false, 'error' => 'no_data_dir']);

$action = isset($in->action) && is_string($in->action) ? $in->action : '';

if ($action === 'check') out(200, ['ok' => true, 'role' => $role]);

if ($action === 'list') {
    $docs = [];
    foreach (glob($dir . '/*.json.php') ?: [] as $file) {
        $id = basename($file, '.json.php');
        if (!validId($id)) continue;
        $text = @file_get_contents($file);
        $doc = $text === false ? null : parseDoc($text);
        if ($doc !== null) $docs[] = ['id' => $id, 'data' => $doc];
    }
    out(200, ['ok' => true, 'role' => $role, 'docs' => $docs]);
}

if ($role === 'reader') out(403, ['ok' => false, 'error' => 'read_only']);

if ($action === 'save') {
    $id = $in->id ?? null;
    $data = $in->data ?? null;
    if (!validId($id) || !is_object($data) || !isset($data->cards) || !is_object($data->cards)) out(400, ['ok' => false, 'error' => 'bad_doc']);
    $fp = @fopen(docFile($dir, $id), 'c+');
    if ($fp === false) out(500, ['ok' => false, 'error' => 'cannot_write']);
    flock($fp, LOCK_EX);
    $oldText = stream_get_contents($fp);
    $old = is_string($oldText) && $oldText !== '' ? parseDoc($oldText) : null;
    if ($old !== null && stamp($old) > stamp($data)) {   // another device saved something newer: keep that
        flock($fp, LOCK_UN);
        fclose($fp);
        out(200, ['ok' => true, 'kept' => 'server', 'data' => $old]);
    }
    ftruncate($fp, 0);
    rewind($fp);
    fwrite($fp, GUARD . json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    fflush($fp);
    flock($fp, LOCK_UN);
    fclose($fp);
    out(200, ['ok' => true, 'kept' => 'yours']);
}

if ($action === 'delete') {
    if ($role !== 'papa') out(403, ['ok' => false, 'error' => 'papa_only']);
    $id = $in->id ?? null;
    if (!validId($id)) out(400, ['ok' => false, 'error' => 'bad_doc']);
    @unlink(docFile($dir, $id));
    out(200, ['ok' => true]);
}

out(400, ['ok' => false, 'error' => 'bad_action']);
