<?php
require __DIR__ . '/firebase.php';
echo fb('GET', 'payments')['code'];
