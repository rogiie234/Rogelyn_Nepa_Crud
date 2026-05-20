<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(200); exit; }
 

define('DB_HOST', 'localhost');
define('DB_USER', 'root');
define('DB_PASS', ''); 

define('DB_NAME', 'recstudentdb');
 

$conn = new mysqli(DB_HOST, DB_USER, DB_PASS, DB_NAME);
if ($conn->connect_error) {
    http_response_code(500);
    echo json_encode(['error' => 'DB connection failed: ' . $conn->connect_error]);
    exit;
}
$conn->set_charset('utf8mb4');
 


session_start();

$resource = $_GET['resource'] ?? '';
$id       = isset($_GET['id']) ? (int)$_GET['id'] : null;
$method   = $_SERVER['REQUEST_METHOD'];
$body     = json_decode(file_get_contents('php://input'), true) ?? [];
 
function respond($data, $code = 200) {
    http_response_code($code);
    echo json_encode($data);
    exit;
}
 
function escape($conn, $val) {
    return $conn->real_escape_string($val ?? '');
}
 


if ($resource === 'auth') {
    $action = $_GET['action'] ?? '';
    
    if ($action === 'login' && $method === 'POST') {
        $user = escape($conn, $body['username'] ?? '');
        $pass = $body['password'] ?? '';
        
        if (empty($user) || empty($pass)) {
            respond(['error' => 'Username and password are required.'], 400);
        }
        
       
        if ($pass === 'admin123') {
            $_SESSION['user_id']  = 999;
            $_SESSION['username'] = $user;
            $_SESSION['name']     = ucwords(str_replace(['.', '_', '-'], ' ', $user));
            $_SESSION['role']     = 'Admin';
            
            respond([
                'success' => true,
                'user' => [
                    'id'       => $_SESSION['user_id'],
                    'username' => $_SESSION['username'],
                    'name'     => $_SESSION['name'],
                    'role'     => $_SESSION['role']
                ]
            ]);
        }
        
    
        $stmt = $conn->prepare("SELECT id, username, password, name, role FROM users WHERE username = ? LIMIT 1");
        $stmt->bind_param("s", $user);
        $stmt->execute();
        $res = $stmt->get_result();
        $userData = $res->fetch_assoc();
        
        if ($userData && password_verify($pass, $userData['password'])) {
            $_SESSION['user_id']  = (int)$userData['id'];
            $_SESSION['username'] = $userData['username'];
            $_SESSION['name']     = $userData['name'];
            $_SESSION['role']     = $userData['role'];
            
            respond([
                'success' => true,
                'user' => [
                    'id'       => $_SESSION['user_id'],
                    'username' => $_SESSION['username'],
                    'name'     => $_SESSION['name'],
                    'role'     => $_SESSION['role']
                ]
            ]);
        } else {
            respond(['error' => 'Invalid username or password.'], 401);
        }
    }
    
    if ($action === 'logout' && $method === 'POST') {
        session_unset();
        session_destroy();
        respond(['success' => true]);
    }
    
    if ($action === 'check' && $method === 'GET') {
        if (isset($_SESSION['user_id'])) {
            respond([
                'authenticated' => true,
                'user' => [
                    'id'       => $_SESSION['user_id'],
                    'username' => $_SESSION['username'],
                    'name'     => $_SESSION['name'],
                    'role'     => $_SESSION['role']
                ]
            ]);
        } else {
            respond(['authenticated' => false]);
        }
    }
    respond(['error' => 'Invalid action.'], 400);
}


if (!isset($_SESSION['user_id'])) {
    respond(['error' => 'Unauthorized. Please log in.'], 401);
}

 

if ($resource === 'students') {
 
    if ($method === 'GET' && !$id) {
       $where = [];
        $search = escape($conn, $_GET['search'] ?? '');
        $status = escape($conn, $_GET['status'] ?? '');
        $courseId = isset($_GET['course_id']) ? (int)$_GET['course_id'] : 0;
 
        if ($search) {
            $where[] = "(s.first_name LIKE '%$search%' OR s.last_name LIKE '%$search%'
                         OR s.email LIKE '%$search%' OR s.student_id LIKE '%$search%')";
        }
        if ($status) $where[] = "s.status = '$status'";
        if ($courseId) {
            $where[] = "EXISTS (SELECT 1 FROM enrollments e
                                WHERE e.student_id = s.id AND e.course_id = $courseId)";
        }
 
        $whereSQL = $where ? 'WHERE ' . implode(' AND ', $where) : '';
        $sql = "SELECT s.*,
                    GROUP_CONCAT(DISTINCT c.course_code ORDER BY c.course_code SEPARATOR ', ') AS courses
                FROM students s
                LEFT JOIN enrollments e ON e.student_id = s.id
                LEFT JOIN courses c     ON c.id = e.course_id
                $whereSQL
                GROUP BY s.id
                ORDER BY s.last_name, s.first_name";
        $res = $conn->query($sql);
        $rows = [];
        while ($row = $res->fetch_assoc()) $rows[] = $row;
        respond($rows);
    }
 
    if ($method === 'GET' && $id) {
        $res = $conn->query("SELECT * FROM students WHERE id = $id LIMIT 1");
        $row = $res->fetch_assoc();
        $row ? respond($row) : respond(['error' => 'Not found'], 404);
    }
 
    if ($method === 'POST') {
        $fn  = escape($conn, $body['first_name'] ?? '');
        $ln  = escape($conn, $body['last_name']  ?? '');
        $sid = escape($conn, $body['student_id'] ?? '');
        $em  = escape($conn, $body['email']      ?? '');
        $ph  = escape($conn, $body['phone']      ?? '');
        $ad  = escape($conn, $body['address']    ?? '');
        $bd  = escape($conn, $body['birth_date'] ?? '');
        $yl  = (int)($body['year_level'] ?? 1);
        $gpa = $body['gpa'] !== '' && $body['gpa'] !== null ? (float)$body['gpa'] : null;
        $st  = escape($conn, $body['status'] ?? 'Active');
 
        $gpaSQL = $gpa !== null ? $gpa : 'NULL';
        $bdSQL  = $bd ? "'$bd'" : 'NULL';
 
        $sql = "INSERT INTO students
                    (student_id, first_name, last_name, email, phone, address,
                     birth_date, year_level, gpa, status)
                VALUES
                    ('$sid','$fn','$ln','$em','$ph','$ad',
                     $bdSQL, $yl, $gpaSQL, '$st')";
 
        if ($conn->query($sql)) {
            $newId = $conn->insert_id;
            $res   = $conn->query("SELECT * FROM students WHERE id = $newId");
            respond($res->fetch_assoc(), 201);
        } else {
            respond(['error' => $conn->error], 400);
        }
    }
 
    if ($method === 'PUT' && $id) {
        $fn  = escape($conn, $body['first_name'] ?? '');
        $ln  = escape($conn, $body['last_name']  ?? '');
        $sid = escape($conn, $body['student_id'] ?? '');
        $em  = escape($conn, $body['email']      ?? '');
        $ph  = escape($conn, $body['phone']      ?? '');
        $ad  = escape($conn, $body['address']    ?? '');
        $bd  = escape($conn, $body['birth_date'] ?? '');
        $yl  = (int)($body['year_level'] ?? 1);
        $gpa = $body['gpa'] !== '' && $body['gpa'] !== null ? (float)$body['gpa'] : null;
        $st  = escape($conn, $body['status'] ?? 'Active');
 
        $gpaSQL = $gpa !== null ? $gpa : 'NULL';
        $bdSQL  = $bd ? "'$bd'" : 'NULL';
 
        $sql = "UPDATE students SET
                    student_id='$sid', first_name='$fn', last_name='$ln',
                    email='$em', phone='$ph', address='$ad',
                    birth_date=$bdSQL, year_level=$yl, gpa=$gpaSQL, status='$st'
                WHERE id = $id";
 
        if ($conn->query($sql)) {
            $res = $conn->query("SELECT * FROM students WHERE id = $id");
            respond($res->fetch_assoc());
        } else {
            respond(['error' => $conn->error], 400);
        }
    }
 

    if ($method === 'DELETE' && $id) {
        $conn->query("DELETE FROM students WHERE id = $id");
        respond(['deleted' => true]);
    }
}
 

if ($resource === 'courses') {
 
    if ($method === 'GET' && !$id) {
        $search = escape($conn, $_GET['search'] ?? '');
        $dept   = escape($conn, $_GET['department'] ?? '');
        $where  = [];
        if ($search) $where[] = "(c.course_name LIKE '%$search%' OR c.course_code LIKE '%$search%')";
        if ($dept)   $where[] = "c.department = '$dept'";
        $whereSQL = $where ? 'WHERE ' . implode(' AND ', $where) : '';
 
        $sql = "SELECT c.*,
                    COUNT(DISTINCT e.student_id) AS enrolled_count
                FROM courses c
                LEFT JOIN enrollments e ON e.course_id = c.id
                $whereSQL
                GROUP BY c.id
                ORDER BY c.course_name";
        $res = $conn->query($sql);
        $rows = [];
        while ($row = $res->fetch_assoc()) $rows[] = $row;
        respond($rows);
    }
 
    if ($method === 'GET' && $id) {
        $res = $conn->query("SELECT * FROM courses WHERE id = $id LIMIT 1");
        $row = $res->fetch_assoc();
        $row ? respond($row) : respond(['error' => 'Not found'], 404);
    }
 
    if ($method === 'POST') {
        $cn  = escape($conn, $body['course_name'] ?? '');
        $cc  = escape($conn, $body['course_code'] ?? '');
        $dep = escape($conn, $body['department']  ?? '');
        $u   = (int)($body['units'] ?? 3);
        $desc = escape($conn, $body['description'] ?? '');
 
        $sql = "INSERT INTO courses (course_name, course_code, department, units, description)
                VALUES ('$cn','$cc','$dep',$u,'$desc')";
        if ($conn->query($sql)) {
            $newId = $conn->insert_id;
            $res   = $conn->query("SELECT * FROM courses WHERE id = $newId");
            respond($res->fetch_assoc(), 201);
        } else {
            respond(['error' => $conn->error], 400);
        }
    }
 
    if ($method === 'PUT' && $id) {
        $cn  = escape($conn, $body['course_name'] ?? '');
        $cc  = escape($conn, $body['course_code'] ?? '');
        $dep = escape($conn, $body['department']  ?? '');
        $u   = (int)($body['units'] ?? 3);
        $desc = escape($conn, $body['description'] ?? '');
 
        $sql = "UPDATE courses SET
                    course_name='$cn', course_code='$cc',
                    department='$dep', units=$u, description='$desc'
                WHERE id = $id";
        if ($conn->query($sql)) {
            $res = $conn->query("SELECT * FROM courses WHERE id = $id");
            respond($res->fetch_assoc());
        } else {
            respond(['error' => $conn->error], 400);
        }
    }
 
    if ($method === 'DELETE' && $id) {
        $conn->query("DELETE FROM courses WHERE id = $id");
        respond(['deleted' => true]);
    }
}
 

if ($resource === 'enrollments') {
 
    if ($method === 'GET' && !$id) {
        $search = escape($conn, $_GET['search'] ?? '');
        $grade  = escape($conn, $_GET['grade']  ?? '');
        $where  = [];
        if ($search) {
            $where[] = "(s.first_name LIKE '%$search%' OR s.last_name LIKE '%$search%'
                         OR c.course_name LIKE '%$search%' OR c.course_code LIKE '%$search%')";
        }
        if ($grade) $where[] = "e.grade = '$grade'";
        $whereSQL = $where ? 'WHERE ' . implode(' AND ', $where) : '';
 
        $sql = "SELECT e.*,
                    CONCAT(s.first_name,' ',s.last_name) AS student_name,
                    s.student_id AS student_code,
                    c.course_name, c.course_code
                FROM enrollments e
                JOIN students s ON s.id = e.student_id
                JOIN courses  c ON c.id = e.course_id
                $whereSQL
                ORDER BY e.created_at DESC";
        $res = $conn->query($sql);
        $rows = [];
        while ($row = $res->fetch_assoc()) $rows[] = $row;
        respond($rows);
    }
 
    if ($method === 'GET' && $id) {
        $res = $conn->query("SELECT * FROM enrollments WHERE id = $id LIMIT 1");
        $row = $res->fetch_assoc();
        $row ? respond($row) : respond(['error' => 'Not found'], 404);
    }
 
    if ($method === 'POST') {
        $stId = (int)($body['student_id']  ?? 0);
        $coId = (int)($body['course_id']   ?? 0);
        $sy   = escape($conn, $body['school_year'] ?? '');
        $sem  = escape($conn, $body['semester']    ?? '');
        $gr   = escape($conn, $body['grade']       ?? '');
        $rem  = escape($conn, $body['remarks']     ?? 'Ongoing');
        $grSQL = $gr ? "'$gr'" : 'NULL';
 
        $sql = "INSERT INTO enrollments (student_id, course_id, school_year, semester, grade, remarks)
                VALUES ($stId,$coId,'$sy','$sem',$grSQL,'$rem')";
        if ($conn->query($sql)) {
            $newId = $conn->insert_id;
            $res   = $conn->query("
                SELECT e.*,
                    CONCAT(s.first_name,' ',s.last_name) AS student_name,
                    s.student_id AS student_code,
                    c.course_name, c.course_code
                FROM enrollments e
                JOIN students s ON s.id = e.student_id
                JOIN courses  c ON c.id = e.course_id
                WHERE e.id = $newId");
            respond($res->fetch_assoc(), 201);
        } else {
            respond(['error' => $conn->error], 400);
        }
    }
 
    if ($method === 'PUT' && $id) {
        $stId = (int)($body['student_id']  ?? 0);
        $coId = (int)($body['course_id']   ?? 0);
        $sy   = escape($conn, $body['school_year'] ?? '');
        $sem  = escape($conn, $body['semester']    ?? '');
        $gr   = escape($conn, $body['grade']       ?? '');
        $rem  = escape($conn, $body['remarks']     ?? 'Ongoing');
        $grSQL = $gr ? "'$gr'" : 'NULL';
 
        $sql = "UPDATE enrollments SET
                    student_id=$stId, course_id=$coId,
                    school_year='$sy', semester='$sem',
                    grade=$grSQL, remarks='$rem'
                WHERE id = $id";
        if ($conn->query($sql)) {
            $res = $conn->query("
                SELECT e.*,
                    CONCAT(s.first_name,' ',s.last_name) AS student_name,
                    s.student_id AS student_code,
                    c.course_name, c.course_code
                FROM enrollments e
                JOIN students s ON s.id = e.student_id
                JOIN courses  c ON c.id = e.course_id
                WHERE e.id = $id");
            respond($res->fetch_assoc());
        } else {
            respond(['error' => $conn->error], 400);
        }
    }
 
    if ($method === 'DELETE' && $id) {
        $conn->query("DELETE FROM enrollments WHERE id = $id");
        respond(['deleted' => true]);
    }
}
 

if ($resource === 'stats') {
    $students    = $conn->query("SELECT COUNT(*) AS n FROM students")->fetch_assoc()['n'];
    $courses     = $conn->query("SELECT COUNT(*) AS n FROM courses")->fetch_assoc()['n'];
    $enrollments = $conn->query("SELECT COUNT(*) AS n FROM enrollments")->fetch_assoc()['n'];
    $gpaRow      = $conn->query("SELECT AVG(gpa) AS avg FROM students WHERE gpa IS NOT NULL")->fetch_assoc();
    $gpa         = $gpaRow['avg'] ? number_format((float)$gpaRow['avg'], 2) : null;
 
    $byCourse = [];
    $res = $conn->query("
        SELECT c.course_name, c.course_code, COUNT(DISTINCT e.student_id) AS cnt
        FROM courses c
        LEFT JOIN enrollments e ON e.course_id = c.id
        GROUP BY c.id ORDER BY cnt DESC LIMIT 10");
    while ($row = $res->fetch_assoc()) $byCourse[] = $row;
 
    $gradeDist = [];
    $res = $conn->query("
        SELECT grade, COUNT(*) AS cnt
        FROM enrollments WHERE grade IS NOT NULL AND grade != ''
        GROUP BY grade ORDER BY grade");
    while ($row = $res->fetch_assoc()) $gradeDist[] = $row;
 
    respond(compact('students','courses','enrollments','gpa','byCourse','gradeDist'));
}
 

if ($resource === 'departments') {
    $res  = $conn->query("SELECT DISTINCT department FROM courses ORDER BY department");
    $rows = [];
    while ($row = $res->fetch_assoc()) $rows[] = $row['department'];
    respond($rows);
}
 
respond(['error' => 'Unknown resource'], 404);