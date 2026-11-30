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
    <main class="reg-shell ob-shell">
      <header class="reg-topbar">
        <a href="ehuli.php" class="brand-ehuli">
          <img src="../assets/images/ehuli-logo.webp" alt="eHuli home" class="brand-logo-img reg-logo-img">
        </a>
        <div class="row wrap">
          <button type="button" class="tb-btn theme-btn-portal" id="ob-theme-btn" data-theme-toggle="web"></button>
          <a href="ehuli.php" class="btn btn-g" id="ob-signin-top">Sign in</a>
        </div>
      </header>

      <div id="ob-session-bar" class="alert al-info ob-session-bar" hidden></div>

      <section class="ob-hero" aria-labelledby="ob-title">
        <div class="hero-eyebrow"><span>Province of Antique &middot; Inter-agency onboarding</span></div>
        <h1 id="ob-title">Get started with eHuli</h1>
        <p>Choose your portal below to review account requirements, regulatory scope, and step-by-step setup across Antique Province</p>
      </section>

      <section class="ob-role-grid" id="ob-role-grid" role="tablist" aria-label="Choose your user portal">
        <button type="button" class="card ob-role-card" role="tab" id="tab-owner" data-ob-role="owner" aria-selected="true" aria-controls="ob-panel">
          <div class="ob-role-top">
            <span class="ob-role-icon" id="ob-ic-owner"></span>
            <span class="badge b-ok">Owner portal</span>
          </div>
          <h2>Vehicle Owner</h2>
          <p>View linked vehicles, track settlement deadlines and demerits, file written contests, and locate Antique offices</p>
        </button>

        <button type="button" class="card ob-role-card" role="tab" id="tab-lto" data-ob-role="lto" aria-selected="false" aria-controls="ob-panel">
          <div class="ob-role-top">
            <span class="ob-role-seal"><img src="../assets/images/Land_Transportation_Office.svg.webp" alt=""></span>
            <span class="badge b-warn">LTO Antique</span>
          </div>
          <h2>LTO Personnel</h2>
          <p>Issue TOP and e-TOP citations, inspect LTO vehicle histories, adjudicate LETAS contests, and record settlements</p>
        </button>

        <button type="button" class="card ob-role-card" role="tab" id="tab-pnp" data-ob-role="pnp" aria-selected="false" aria-controls="ob-panel">
          <div class="ob-role-top">
            <span class="ob-role-seal"><img src="../assets/images/pnp.webp" alt=""></span>
            <span class="badge b-info">PNP Antique / HPG</span>
          </div>
          <h2>PNP Personnel</h2>
          <p>Issue municipal TCT/OVR or deputized TOP citations, manage Antique PHPT clearances, and track agency cases</p>
        </button>
      </section>

      <section id="ob-panel" class="ob-panel" role="tabpanel" aria-labelledby="tab-owner" aria-live="polite"></section>

      <section class="grid g3 sect ob-standards" aria-label="Platform standards">
        <div class="card card-b">
          <h3>RA 10173 Data Privacy</h3>
          <p>Vehicle histories and violation records stay private to verified linked owners and authorized enforcement personnel within their agency scope.</p>
        </div>
        <div class="card card-b">
          <h3>DOTr MC 2026-001 Window</h3>
          <p>LTO TOP and e-TOP citations use a 15-working-day settlement window excluding weekends and declared Philippine and Antique holidays.</p>
        </div>
        <div class="card card-b">
          <h3>Verified Access Only</h3>
          <p>Every owner ownership claim and LTO/PNP officer account is verified by a province administrator before portal access is activated.</p>
        </div>
      </section>

      <footer class="ob-foot">
        <span>eHuli &middot; Traffic Violation Monitoring &amp; Vehicle History Management System &middot; Province of Antique</span>
      </footer>
    </main>
  </div>

  <script src="../assets/js/data.js"></script>
  <script src="../assets/js/core.js"></script>
  <script src="../assets/js/onboarding.js"></script>
</body>
</html>
