from sqlalchemy import Column, Integer, String, Date, Text, Boolean, TIMESTAMP, ForeignKey, BigInteger, LargeBinary
from sqlalchemy.sql import func
from backend.database import Base

class User(Base):
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(50), nullable=True)
    first_name = Column(String(50), nullable=False)
    last_name = Column(String(50), nullable=False)
    email = Column(String(100), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    birth_date = Column(Date, nullable=False)
    class_type = Column("class", String(10), nullable=False)
    bio = Column(Text, nullable=True)
    avatar_data = Column(LargeBinary, nullable=True)
    avatar_mime_type = Column(String(50), nullable=True)
    outfit_url = Column(Text, nullable=True)  # ВОЗВРАЩАЕМ!
    is_online = Column(Boolean, default=False)
    last_seen = Column(TIMESTAMP, nullable=True)
    current_room_id = Column(Integer, nullable=True)
    created_at = Column(TIMESTAMP, server_default=func.now())
    updated_at = Column(TIMESTAMP, server_default=func.now(), onupdate=func.now())

class Room(Base):
    __tablename__ = "rooms"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    description = Column(Text, nullable=True)
    image_data = Column(LargeBinary, nullable=True)
    image_mime_type = Column(String(50), nullable=True)
    is_cabin = Column(Boolean, default=False)
    class_access = Column(String(10), nullable=True)
    has_food = Column(Boolean, default=False)
    has_sleep = Column(Boolean, default=False)
    has_hygiene = Column(Boolean, default=False)

class Cabin(Base):
    __tablename__ = "cabins"
    
    id = Column(Integer, primary_key=True, index=True)
    room_id = Column(Integer, ForeignKey("rooms.id"), nullable=False)
    number = Column(String(20), nullable=False)
    class_type = Column(String(10), nullable=False)
    max_occupancy = Column(Integer, default=2)
    current_occupancy = Column(Integer, default=0)
    is_locked = Column(Boolean, default=False)
    owner_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(TIMESTAMP, server_default=func.now())

class UserCabin(Base):
    __tablename__ = "user_cabins"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    cabin_id = Column(Integer, ForeignKey("cabins.id"), nullable=False)
    is_primary = Column(Boolean, default=True)
    checked_in_at = Column(TIMESTAMP, server_default=func.now())

class Message(Base):
    __tablename__ = "messages"
    
    id = Column(BigInteger, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    room_id = Column(Integer, nullable=True)
    room_name = Column(String(100), nullable=True)
    message_type = Column(String(20), nullable=False)
    message = Column(Text, nullable=False)
    mentioned_users = Column(Text, nullable=True)
    mentioned_rooms = Column(Text, nullable=True)
    created_at = Column(TIMESTAMP, server_default=func.now())

class UserStat(Base):
    __tablename__ = "user_stats"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False)
    money = Column(Integer, default=100)
    warmth = Column(Integer, default=100)
    food = Column(Integer, default=100)
    water = Column(Integer, default=100)
    sleep = Column(Integer, default=100)
    hygiene = Column(Integer, default=100)
    intoxication = Column(Integer, default=0)
    mood = Column(Integer, default=100)
    updated_at = Column(TIMESTAMP, server_default=func.now(), onupdate=func.now())

# ============================================
# ИВЕНТЫ
# ============================================

class Event(Base):
    __tablename__ = "events"
    
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(200), nullable=False)
    description = Column(Text, nullable=False)
    weather = Column(String(100), nullable=True)
    temperature = Column(Integer, nullable=True)
    start_time = Column(TIMESTAMP, nullable=False)
    end_time = Column(TIMESTAMP, nullable=False)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(TIMESTAMP, server_default=func.now())
    updated_at = Column(TIMESTAMP, server_default=func.now(), onupdate=func.now())