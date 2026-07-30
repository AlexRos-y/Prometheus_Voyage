-- Подключаемся к БД
\c prometheus_voyage;

-- Удаляем старые таблицы
DROP TABLE IF EXISTS user_stats CASCADE;
DROP TABLE IF EXISTS messages CASCADE;
DROP TABLE IF EXISTS rooms CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- ============================================
-- ТАБЛИЦА: users (БЕЗ ВНЕШНИХ КЛЮЧЕЙ)
-- ============================================
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    title VARCHAR(20) NOT NULL,
    first_name VARCHAR(50) NOT NULL,
    last_name VARCHAR(50) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    birth_date DATE NOT NULL,
    class VARCHAR(10) NOT NULL,
    bio TEXT,
    avatar_url TEXT,
    current_room_id INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- ТАБЛИЦА: rooms
-- ============================================
CREATE TABLE rooms (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    class_access VARCHAR(10)
);

-- ============================================
-- ТАБЛИЦА: messages
-- ============================================
CREATE TABLE messages (
    id BIGSERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    room_id INTEGER,
    room_name VARCHAR(100),
    message_type VARCHAR(20) NOT NULL,
    message TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- ТАБЛИЦА: user_stats
-- ============================================
CREATE TABLE user_stats (
    id SERIAL PRIMARY KEY,
    user_id INTEGER UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    money INTEGER DEFAULT 100,
    warmth INTEGER DEFAULT 100,
    food INTEGER DEFAULT 100,
    water INTEGER DEFAULT 100,
    sleep INTEGER DEFAULT 100,
    hygiene INTEGER DEFAULT 100,
    intoxication INTEGER DEFAULT 0,
    mood INTEGER DEFAULT 100,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- ДОБАВЛЯЕМ КОМНАТЫ (РУССКИЙ ТЕКСТ В UTF-8)
-- ============================================
INSERT INTO rooms (id, name, description, class_access) VALUES 
(1, 'Главный салон 1-го класса', 'Роскошный салон для пассажиров первого класса', '1'),
(2, 'Салон туристического класса', 'Уютный салон для пассажиров туристического класса', '2');

-- ============================================
-- ДОБАВЛЯЕМ ТЕСТОВЫХ ПОЛЬЗОВАТЕЛЕЙ
-- ============================================
INSERT INTO users (title, first_name, last_name, email, password_hash, birth_date, class, bio, current_room_id) VALUES 
('capt', 'Эдвард', 'Робертс', 'captain@prometheus.com', 'Snail2010', '1875-03-20', 'crew', 'Капитан M.V. Prometheus, 25 лет в море.', 1),
('sir', 'Генри', 'Смит', 'henry.smith@example.com', 'Snail2010', '1885-05-15', '1', 'Британский промышленник.', 1),
('lady', 'Элизабет', 'Уайт', 'elizabeth.white@example.com', 'Snail2010', '1890-08-22', '1', 'Аристократка.', 1),
('mr', 'Джон', 'Браун', 'john.brown@example.com', 'Snail2010', '1882-11-10', '2', 'Американский бизнесмен.', 2),
('miss', 'Маргарет', 'Дэвис', 'margaret.davis@example.com', 'Snail2010', '1895-12-03', '3', 'Эмигрантка.', 2);

-- ============================================
-- СОЗДАЁМ СТАТИСТИКУ
-- ============================================
INSERT INTO user_stats (user_id)
SELECT id FROM users
ON CONFLICT (user_id) DO NOTHING;

-- Проверяем
SELECT * FROM users;
SELECT * FROM rooms;