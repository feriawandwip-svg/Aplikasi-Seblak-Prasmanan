<?php

session_start();

unset($_SESSION['sbl_staf_id'], $_SESSION['sbl_staf_role'], $_SESSION['sbl_staf_nama']);

header('Location: login.php');
exit;
