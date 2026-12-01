<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/config/headers.php';
ehuli_send_page_headers();
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#141518">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <title>Getting started &middot; eHuli &mdash; Antique Province</title>
  <meta name="description" content="Role-based onboarding guide for Vehicle Owners, LTO Personnel, and PNP Personnel using the eHuli Traffic Violation Monitoring and Vehicle History System in Antique Province.">
  <link rel="icon" type="image/webp" href="../assets/images/ehuli-icon.webp">
  <link rel="apple-touch-icon" href="../assets/images/ehuli-icon.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans:wght@400;500;600&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="../assets/css/ehuli.css">
</head>
<body>
  <div class="reg-page ob-page">
    <header class="ob-header">
      <div class="ob-header-inner">
        <div class="ob-brand-group">
          <a href="../" class="brand-ehuli">
            <img src="../assets/images/ehuli-logo.webp" alt="eHuli home" class="brand-logo-img ob-logo-img">
          </a>
          <span class="ob-top-sep" aria-hidden="true"></span>
          <div class="ob-brand-meta">
            <strong>Traffic Violation &amp; Vehicle History</strong>
            <span>Province of Antique</span>
          </div>
        </div>
        <div class="row wrap ob-top-actions">
          <button type="button" class="tb-btn theme-btn-portal" id="ob-theme-btn" data-theme-toggle="web"></button>
          <a href="ehuli.php" class="btn btn-g sm" id="ob-signin-top">Sign in</a>
        </div>
      </div>
    </header>

    <main class="ob-shell">
      <div class="ob-intro">
        <h1 id="ob-title">Get started with eHuli</h1>
        <p>Choose your role to see what to prepare, how approval works, and what you can do in your portal.</p>
      </div>

      <section class="ob-role-grid" id="ob-role-grid" role="tablist" aria-label="Choose your user portal">
        <button type="button" class="card ob-role-card" role="tab" id="tab-owner" data-ob-role="owner" aria-selected="true" aria-controls="ob-panel">
          <span class="ob-role-icon" id="ob-ic-owner"></span>
          <span class="ob-role-meta">
            <strong>Vehicle owner</strong>
            <span>Track your vehicles and citations</span>
          </span>
          <span class="ob-role-radio" aria-hidden="true"></span>
        </button>

        <button type="button" class="card ob-role-card" role="tab" id="tab-lto" data-ob-role="lto" aria-selected="false" aria-controls="ob-panel" tabindex="-1">
          <span class="ob-role-seal"><img src="../assets/images/Land_Transportation_Office.svg.webp" alt=""></span>
          <span class="ob-role-meta">
            <strong>LTO personnel</strong>
            <span>Record citations and settlements</span>
          </span>
          <span class="ob-role-radio" aria-hidden="true"></span>
        </button>

        <button type="button" class="card ob-role-card" role="tab" id="tab-pnp" data-ob-role="pnp" aria-selected="false" aria-controls="ob-panel" tabindex="-1">
          <span class="ob-role-seal"><img src="../assets/images/pnp.webp" alt=""></span>
          <span class="ob-role-meta">
            <strong>PNP personnel</strong>
            <span>Manage tickets and clearances</span>
          </span>
          <span class="ob-role-radio" aria-hidden="true"></span>
        </button>
      </section>

      <section id="ob-panel" class="ob-panel" role="tabpanel" aria-labelledby="tab-owner"></section>
      <noscript>
        <p>Enable JavaScript to use the role guides. You can also open an account form directly.</p>
        <ul>
          <li><a href="owner-register.php">Create owner account</a></li>
          <li><a href="personnel-register.php?agency=LTO">Request LTO access</a></li>
          <li><a href="personnel-register.php?agency=PNP">Request PNP access</a></li>
        </ul>
      </noscript>
    </main>

    <footer class="ob-foot">
      <div class="ob-foot-inner">
        <span>eHuli &middot; Traffic Violation Monitoring &amp; Vehicle History Management System</span>
        <span class="ob-foot-meta">Province of Antique</span>
      </div>
    </footer>
  </div>

  <script src="../assets/js/data.js"></script>
  <script src="../assets/js/core.js"></script>
  <script src="../assets/js/onboarding.js"></script>
</body>
</html>
