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
  <title>eHuli · Traffic Violation Monitoring &amp; Vehicle History — Antique Province</title>
  <meta name="description" content="eHuli is a responsive web-based traffic violation monitoring and vehicle history management system for authorized LTO and PNP personnel and verified vehicle owners in Antique Province.">
  <link rel="icon" type="image/webp" href="../assets/images/ehuli-icon.webp">
  <link rel="apple-touch-icon" href="../assets/images/ehuli-icon.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans:wght@400;500;600&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="../assets/css/ehuli.css?v=<?= (int) @filemtime(dirname(__DIR__) . '/assets/css/ehuli.css') ?>">
</head>
<body>
  <div class="land-split">
    <!-- Left Half: Quiet Asphalt Showcase with Antique Cartographic Grid & Inter-Agency Seals -->
    <section class="ls-hero" aria-label="About eHuli">
      <svg class="ls-road-art" viewBox="0 0 720 820" fill="none" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
        <g stroke="currentColor" stroke-opacity="0.06" stroke-width="1">
          <line x1="0" y1="164" x2="720" y2="164"/>
          <line x1="0" y1="328" x2="720" y2="328"/>
          <line x1="0" y1="492" x2="720" y2="492"/>
          <line x1="0" y1="656" x2="720" y2="656"/>
          <line x1="180" y1="0" x2="180" y2="820"/>
          <line x1="360" y1="0" x2="360" y2="820"/>
          <line x1="540" y1="0" x2="540" y2="820"/>
        </g>
        <g stroke="currentColor" stroke-opacity="0.1" stroke-width="1.25">
          <path d="M-20 790 C130 620, 340 490, 740 310"/>
          <path d="M40 830 C190 655, 395 530, 745 360"/>
          <path d="M12 810 C162 638, 368 510, 742 335" stroke-dasharray="10 10" stroke-opacity="0.16"/>
          <path d="M275 595 L420 745" stroke-opacity="0.08"/>
          <path d="M385 525 L555 700" stroke-opacity="0.08"/>
          <path d="M498 455 L690 650" stroke-opacity="0.08"/>
        </g>
      </svg>

      <div class="ls-hero-inner">
        <div class="ls-brand-row">
          <div class="ls-brand-logo">
            <img src="../assets/images/ehuli-logo.webp" alt="eHuli" class="login-hero-logo">
          </div>
          <span class="ls-province-pill">Province of Antique</span>
        </div>

        <div class="ls-hero-copy">
          <h2 class="ls-headline">
            Traffic records, vehicle history, and clearer access across Antique
          </h2>
          <p class="ls-sublead">
            Shared violation registry and vehicle history lookup for LTO Antique, PNP Antique, and verified vehicle owners
          </p>

          <div class="ls-agency-card">
            <div class="ls-agency-head">Province of Antique &middot; Inter-agency portal</div>
            <div class="ls-agency-body">
              <div class="ls-emblem-unit" title="Land Transportation Office (LTO) — Antique">
                <div class="ls-emblem-wrap">
                  <img src="../assets/images/Land_Transportation_Office.svg.webp" alt="Land Transportation Office Official Seal">
                </div>
                <div class="ls-emblem-meta">
                  <b>LTO Antique</b>
                  <small>Land Transportation Office</small>
                </div>
              </div>

              <div class="ls-emblem-divider" aria-hidden="true"></div>

              <div class="ls-emblem-unit" title="Philippine National Police (PNP) — Antique">
                <div class="ls-emblem-wrap">
                  <img src="../assets/images/pnp.webp" alt="Philippine National Police Official Seal">
                </div>
                <div class="ls-emblem-meta">
                  <b>PNP Antique</b>
                  <small>Philippine National Police</small>
                </div>
              </div>
            </div>
          </div>

          <div class="ls-record-preview" aria-hidden="true">
            <div class="ls-rp-top">
              <span class="plate sm"><b>FAP 4821</b></span>
              <span class="ls-rp-code mono">EH-2026-0392</span>
              <span class="ls-rp-state">Under review</span>
            </div>
            <div class="ls-rp-meta">
              <span>San Jose de Buenavista</span>
              <span class="mono">e-TOP &middot; 15 working days</span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Right Half: Quiet Sign-In Surface -->
    <main class="ls-panel" aria-label="Sign In">
      <div class="ls-top-actions">
        <button type="button" class="tb-btn theme-btn-portal" id="portal-theme-btn" data-theme-toggle="web"></button>
      </div>

      <div class="ls-auth-box" id="auth-panel">
        <div class="ls-auth-head">
          <h1 class="ls-auth-title">Sign in to eHuli</h1>
          <p class="ls-auth-subtitle" id="form-badge">Access your account</p>
        </div>

        <!-- 3-Option Segmented Account Switcher: Vehicle Owner | LTO Personnel | PNP Personnel -->
        <div class="ls-role-pills" id="role-pill-group" role="group" aria-label="Choose Your Account Type">
          <button type="button" class="ls-role-pill active" data-account="owner" aria-pressed="true">
            <span class="ls-pill-ic" id="pill-ic-owner"></span>
            <span class="ls-pill-txt">Vehicle<br>Owner</span>
          </button>
          <button type="button" class="ls-role-pill" data-account="lto" aria-pressed="false">
            <img src="../assets/images/Land_Transportation_Office.svg.webp" alt="" class="ls-pill-seal">
            <span class="ls-pill-txt">LTO<br>Personnel</span>
          </button>
          <button type="button" class="ls-role-pill" data-account="pnp" aria-pressed="false">
            <img src="../assets/images/pnp.webp" alt="" class="ls-pill-seal">
            <span class="ls-pill-txt">PNP<br>Personnel</span>
          </button>
        </div>

        <!-- Contextual Administrator Mode Banner -->
        <div class="ls-admin-banner" id="admin-mode-bar" hidden>
          <span class="ls-admin-ic" id="admin-ic"></span>
          <div class="grow">
            <b>System Administrator Login</b>
            <small>Restricted to authorized internal administrators</small>
          </div>
          <button type="button" class="ls-admin-exit" id="exit-admin-btn">Switch</button>
        </div>

        <div id="auth-alert" aria-live="polite"></div>

        <form id="auth-form" aria-describedby="signin-status">
          <div class="service-notice" id="signin-status">Connecting to sign-in service</div>

          <div class="ls-field">
            <label for="username-input" id="username-label">Username or email</label>
            <div class="ls-input-wrap">
              <span class="ls-left-ic" id="u-ic"></span>
              <input type="text" class="ls-input" id="username-input" name="username" placeholder="Username, license number, or email" autocomplete="username" required maxlength="190" disabled>
            </div>
          </div>

          <div class="ls-field">
            <label for="password-input">Password</label>
            <div class="ls-input-wrap">
              <span class="ls-left-ic" id="p-ic"></span>
              <input type="password" class="ls-input ls-input-pw" id="password-input" name="password" placeholder="Password" autocomplete="current-password" required maxlength="72" disabled>
              <button type="button" class="ls-eye-btn" id="eye-btn" aria-label="Show password"></button>
            </div>
          </div>

          <div class="ls-aux-row">
            <label class="ls-remember">
              <input type="checkbox" id="remember-role">
              <span>Remember me</span>
            </label>
            <button type="button" class="ls-forgot-btn" id="forgot-link">Forgot password?</button>
          </div>

          <button type="submit" class="ls-submit-btn" id="submit-btn" disabled aria-describedby="signin-status">
            <span id="btn-text">Sign in</span>
          </button>
        </form>

        <div class="ls-footer-links">
          <button type="button" class="ls-admin-link" id="admin-toggle-btn">
            <span>System administrator login</span>
            <span class="ls-ext-arrow" aria-hidden="true">&#8599;</span>
          </button>

          <div class="ls-register-row" id="bottom-action"></div>

          <p class="ls-footnote">Access is restricted to authorized users</p>
        </div>
      </div>
    </main>
  </div>

  <script src="../assets/js/data.js"></script>
  <script src="../assets/js/core.js"></script>
  <script src="../assets/js/portal.js"></script>
</body>
</html>
