<?php
declare(strict_types=1);

$dir = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/index.php')), '/');
$dir = preg_replace('#/{2,}#', '/', $dir) ?? '';
$target = ($dir !== '' ? $dir : '') . '/php/ehuli.php';
$query = str_replace(["\r", "\n"], '', (string) ($_SERVER['QUERY_STRING'] ?? ''));
if ($query !== '') {
    $target .= '?' . $query;
}

header('Location: ' . $target, true, 302);
exit;
