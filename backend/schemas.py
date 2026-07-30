from pydantic import BaseModel
from datetime import date, datetime
from typing import Optional, List

class UserBase(BaseModel):
    title: Optional[str] = None
    first_name: str
    last_name: str
    email: str
    birth_date: date
    class_type: str
    bio: Optional[str] = None
    outfit_url: Optional[str] = None  # ВОЗВРАЩАЕМ!

class UserCreate(UserBase):
    password: str

class UserUpdate(BaseModel):
    title: Optional[str] = None
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    email: Optional[str] = None
    birth_date: Optional[date] = None
    class_type: Optional[str] = None
    bio: Optional[str] = None
    outfit_url: Optional[str] = None  # ВОЗВРАЩАЕМ!
    password: str

class UserResponse(UserBase):
    id: int
    created_at: datetime
    
    class Config:
        from_attributes = True

class RoomBase(BaseModel):
    name: str
    description: Optional[str] = None
    # image_url: Optional[str] = None
    is_cabin: bool = False
    class_access: Optional[str] = None
    has_food: bool = False
    has_sleep: bool = False
    has_hygiene: bool = False

class RoomCreate(RoomBase):
    pass

class RoomUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    image_url: Optional[str] = None
    is_cabin: Optional[bool] = None
    class_access: Optional[str] = None
    has_food: Optional[bool] = None
    has_sleep: Optional[bool] = None
    has_hygiene: Optional[bool] = None

class RoomResponse(RoomBase):
    id: int
    
    class Config:
        from_attributes = True

class UserStatsResponse(BaseModel):
    user_id: int
    money: int
    warmth: int
    food: int
    water: int
    sleep: int
    hygiene: int
    intoxication: int
    mood: int
    
    class Config:
        from_attributes = True


class CabinBase(BaseModel):
    room_id: int
    number: str
    class_type: str
    max_occupancy: int = 2

class CabinCreate(CabinBase):
    pass

class CabinResponse(CabinBase):
    id: int
    current_occupancy: int
    is_locked: bool
    owner_id: Optional[int] = None
    created_at: datetime
    
    class Config:
        from_attributes = True

class CabinWithRoomResponse(CabinResponse):
    room_name: str
    
    class Config:
        from_attributes = True

class UserCabinResponse(BaseModel):
    id: int
    user_id: int
    cabin_id: int
    is_primary: bool
    checked_in_at: datetime
    
    class Config:
        from_attributes = True


# ============================================
# ИВЕНТЫ
# ============================================

class EventBase(BaseModel):
    title: str
    description: str
    weather: Optional[str] = None
    temperature: Optional[int] = None
    start_time: datetime
    end_time: datetime

class EventCreate(EventBase):
    pass

class EventUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    weather: Optional[str] = None
    temperature: Optional[int] = None
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    is_active: Optional[bool] = None

class EventResponse(EventBase):
    id: int
    is_active: bool
    created_at: datetime
    updated_at: datetime
    created_by: Optional[int] = None
    
    class Config:
        from_attributes = True