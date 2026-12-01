<?php
/**
 * templates/config.php — Shablloni i config.php për instalimin e klientit
 */
return <<<'PHP'
<?php
// Konfigurimi i databazës së klientit — gjeneruar gjatë instalimit
define('DB_HOST', {{DB_HOST}});
define('DB_PORT', {{DB_PORT}});
define('DB_NAME', {{DB_NAME}});
define('DB_USER', {{DB_USER}});
define('DB_PASS', {{DB_PASS}});
define('DB_SOCKET', {{DB_SOCKET}});
define('AKTIVIZIM_URL', {{AKTIVIZIM_URL}});
PHP;
