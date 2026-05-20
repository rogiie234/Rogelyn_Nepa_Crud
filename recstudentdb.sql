

CREATE DATABASE IF NOT EXISTS `recstudentdb` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `recstudentdb`;

DROP TABLE IF EXISTS `enrollments`;
DROP TABLE IF EXISTS `courses`;
DROP TABLE IF EXISTS `students`;
DROP TABLE IF EXISTS `users`;

CREATE TABLE `users` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `username` VARCHAR(50) NOT NULL UNIQUE,
  `password` VARCHAR(255) NOT NULL,
  `name` VARCHAR(100) NOT NULL,
  `role` VARCHAR(50) NOT NULL DEFAULT 'Admin',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `students` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `student_id` VARCHAR(50) NOT NULL UNIQUE COMMENT 'Academic student code (e.g. 2026-0001)',
  `first_name` VARCHAR(100) NOT NULL,
  `last_name` VARCHAR(100) NOT NULL,
  `email` VARCHAR(150) NOT NULL UNIQUE,
  `phone` VARCHAR(50) DEFAULT NULL,
  `address` TEXT DEFAULT NULL,
  `birth_date` DATE DEFAULT NULL,
  `year_level` INT NOT NULL DEFAULT 1,
  `gpa` DECIMAL(3, 2) DEFAULT NULL,
  `status` VARCHAR(50) NOT NULL DEFAULT 'Active',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `courses` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `course_name` VARCHAR(150) NOT NULL,
  `course_code` VARCHAR(50) NOT NULL UNIQUE COMMENT 'Academic course code (e.g. CS101)',
  `department` VARCHAR(100) NOT NULL,
  `units` INT NOT NULL DEFAULT 3,
  `description` TEXT DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `enrollments` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `student_id` INT NOT NULL COMMENT 'References students.id (INT PK)',
  `course_id` INT NOT NULL COMMENT 'References courses.id (INT PK)',
  `school_year` VARCHAR(20) NOT NULL,
  `semester` VARCHAR(20) NOT NULL,
  `grade` VARCHAR(10) DEFAULT NULL,
  `remarks` VARCHAR(50) NOT NULL DEFAULT 'Ongoing',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  
  INDEX `idx_enrollments_student` (`student_id`),
  INDEX `idx_enrollments_course` (`course_id`),

  
  CONSTRAINT `uq_student_course_semester` UNIQUE (`student_id`, `course_id`, `school_year`, `semester`),
  
  
  CONSTRAINT `fk_enrollments_student` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_enrollments_course` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `users` (`id`, `username`, `password`, `name`, `role`) VALUES
(1, 'admin', '$2y$10$v89vHIKW93irpXPLHizDEekClNOLkMqltWIkUFeoRQZO0KOg7rpeO', 'Administrator', 'Admin');

INSERT INTO `courses` (`id`, `course_name`, `course_code`, `department`, `units`, `description`) VALUES
(1, 'Introduction to Computer Science', 'CS101', 'College of Computer Studies', 3, 'Fundamental concepts of programming, algorithms, and computational thinking.'),
(2, 'Database Management Systems', 'IT202', 'College of Computer Studies', 3, 'Introduction to relational databases, SQL language, schema design, and transaction management.'),
(3, 'Data Structures and Algorithms', 'CS201', 'College of Computer Studies', 4, 'Advanced study of software data representations, stacks, queues, trees, graphs, and sorting/searching algorithms.'),
(4, 'Web Systems and Technologies', 'IT301', 'College of Computer Studies', 3, 'Modern frontend and backend web development using HTML, CSS, JavaScript, PHP, and modern frameworks.'),
(5, 'Quantitative Methods in Business', 'BUS205', 'College of Business Administration', 3, 'Mathematical models and statistical tools applied to business planning and decision-making.');

INSERT INTO `students` (`id`, `student_id`, `first_name`, `last_name`, `email`, `phone`, `address`, `birth_date`, `year_level`, `gpa`, `status`) VALUES
(1, '2026-0001', 'Alice', 'Smith', 'alice.smith@example.com', '09171234567', 'Manila, Philippines', '2005-04-12', 2, 1.75, 'Active'),
(2, '2026-0002', 'Bob', 'Johnson', 'bob.johnson@example.com', '09187654321', 'Cebu, Philippines', '2004-09-25', 3, 2.25, 'Active'),
(3, '2026-0003', 'Charlie', 'Brown', 'charlie.brown@example.com', '09199887766', 'Davao, Philippines', '2006-01-15', 1, NULL, 'Active');

INSERT INTO `enrollments` (`id`, `student_id`, `course_id`, `school_year`, `semester`, `grade`, `remarks`) VALUES
(1, 1, 1, '2025-2026', '1st Semester', '1.50', 'Passed'),
(2, 1, 2, '2025-2026', '2nd Semester', NULL, 'Ongoing'),
(3, 2, 2, '2025-2026', '2nd Semester', '2.00', 'Passed'),
(4, 2, 3, '2025-2026', '2nd Semester', '2.50', 'Passed'),
(5, 3, 1, '2025-2026', '1st Semester', 'INC', 'Incomplete');
