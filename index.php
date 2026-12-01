<?php
declare(strict_types=1);

$dir = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/index.php')), '/');
$dir = preg_replace('#/{2,}#', '/', $dir) ?? '';
$signIn = in_array($_GET['role'] ?? null, ['owner', 'personnel', 'admin'], true)
    || isset($_GET['out']) || isset($_GET['expired']) || isset($_GET['denied']);
$target = $dir . ($signIn ? '/php/ehuli.php' : '/php/onboarding.php');
$query = str_replace(["\r", "\n"], '', (string) ($_SERVER['QUERY_STRING'] ?? ''));
if ($query !== '') {
    $target .= '?' . $query;
}

header('Location: ' . $target, true, 302);
exit;
