from fastapi import FastAPI, Depends, HTTPException, File, UploadFile, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session
from typing import List, Optional
import os
import shutil
import uuid
from datetime import datetime
from pydantic import BaseModel

from backend import models, schemas, crud
from backend.database import engine, get_db

import socketio
import base64
import json

# ============================================
# ПРИЛОЖЕНИЕ
# ============================================

sio = socketio.AsyncServer(
    cors_allowed_origins="*",
    async_mode='asgi',
    logger=True,
    engineio_logger=True,
    ping_timeout=60,
    ping_interval=25
)

app = FastAPI(title="Prometheus Voyage API", version="0.3.0")

# ============================================
# CORS — РАЗРЕШАЕМ ВСЁ ДЛЯ РАЗРАБОТКИ
# ============================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:8001",
        "http://127.0.0.1:8001",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "*"  # На время разработки разрешаем всё
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"]
)

app.mount("/socket.io/", socketio.ASGIApp(sio, other_asgi_app=app))

models.Base.metadata.create_all(bind=engine)

# ============================================
# СОСТОЯНИЯ
# ============================================

active_sessions = {}  # sid -> user_id

# ============================================
# МОДЕЛЬ ДЛЯ РЕГИСТРАЦИИ (НЕ ИСПОЛЬЗУЕТСЯ, НО ОСТАВЛЯЕМ)
# ============================================

class RegisterRequest(BaseModel):
    title: Optional[str] = None
    first_name: str
    last_name: str
    email: str
    password: str
    birth_date: str
    class_type: str
    bio: Optional[str] = ""
    cabin_id: Optional[int] = None

# ============================================
# ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
# ============================================

def ensure_utf8(obj):
    if isinstance(obj, str):
        return obj.encode('utf-8', errors='ignore').decode('utf-8')
    elif isinstance(obj, dict):
        return {ensure_utf8(k): ensure_utf8(v) for k, v in obj.items()}
    elif isinstance(obj, list):
        return [ensure_utf8(item) for item in obj]
    else:
        return obj

async def broadcast_online_users():
    """Отправить список онлайн-игроков всем"""
    db = next(get_db())
    online_users = db.query(models.User).filter(models.User.is_online == True).all()
    users_data = []
    for u in online_users:
        users_data.append({
            "id": u.id,
            "first_name": u.first_name,
            "last_name": u.last_name,
            "title": u.title,
            "class_type": u.class_type,
            "outfit_url": u.outfit_url,
            "room_id": u.current_room_id or 1
        })
    await sio.emit('online_users', {'users': users_data})

# ============================================
# ЭНДПОИНТЫ
# ============================================

@app.get("/")
def root():
    return {"message": "Prometheus Voyage API", "status": "running"}

# ============================================
# ПОИСК
# ============================================

@app.get("/api/users/search")
def search_users(query: str, db: Session = Depends(get_db)):
    if not query or len(query) < 1:
        return []
    users = db.query(models.User).filter(
        (models.User.first_name.ilike(f"%{query}%")) |
        (models.User.last_name.ilike(f"%{query}%")) |
        ((models.User.first_name + " " + models.User.last_name).ilike(f"%{query}%"))
    ).limit(10).all()
    return [{
        "id": u.id,
        "name": f"{u.first_name} {u.last_name}",
        "first_name": u.first_name,
        "last_name": u.last_name,
        "title": u.title
    } for u in users]

@app.get("/api/rooms/search")
def search_rooms(query: str, db: Session = Depends(get_db)):
    if not query or len(query) < 1:
        return []
    rooms = db.query(models.Room).filter(
        models.Room.name.ilike(f"%{query}%")
    ).limit(10).all()
    return [{"id": r.id, "name": r.name} for r in rooms]

# ============================================
# ПОЛЬЗОВАТЕЛИ
# ============================================

@app.get("/api/users")
def get_users(db: Session = Depends(get_db)):
    users = crud.get_users(db)
    return [{
        "id": u.id,
        "title": u.title,
        "first_name": u.first_name,
        "last_name": u.last_name,
        "email": u.email,
        "birth_date": u.birth_date.isoformat(),
        "class_type": u.class_type,
        "bio": u.bio,
        "created_at": u.created_at
    } for u in users]

@app.get("/api/users/{user_id}")
def get_user(user_id: int, db: Session = Depends(get_db)):
    user = crud.get_user(db, user_id)
    if not user:
        raise HTTPException(404, "User not found")
    return {
        "id": user.id,
        "title": user.title,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "email": user.email,
        "birth_date": user.birth_date.isoformat(),
        "class_type": user.class_type,
        "bio": user.bio,
        "outfit_url": user.outfit_url,  # <--- ДОБАВИТЬ!
        "created_at": user.created_at
    }

@app.get("/api/users/{user_id}/room")
def get_user_room(user_id: int, db: Session = Depends(get_db)):
    user = crud.get_user(db, user_id)
    if not user:
        raise HTTPException(404, "User not found")
    room_id = user.current_room_id or 1
    room = crud.get_room(db, room_id)
    return {
        "room_id": room_id,
        "room_name": room.name if room else "First Class Grand Salon"
    }

@app.post("/api/users/{user_id}/room")
def set_user_room(
    user_id: int,
    room_id: int = Form(...),
    db: Session = Depends(get_db)
):
    user = crud.get_user(db, user_id)
    if not user:
        raise HTTPException(404, "User not found")
    user.current_room_id = room_id
    db.commit()
    db.refresh(user)
    room = crud.get_room(db, room_id)
    return {
        "room_id": room_id,
        "room_name": room.name if room else "First Class Grand Salon"
    }

@app.post("/api/login")
def login(
    email: str = Form(...),
    password: str = Form(...),
    db: Session = Depends(get_db)
):
    user = crud.get_user_by_email(db, email)
    if not user:
        raise HTTPException(401, "Invalid email or password")
    if user.password_hash != password:
        raise HTTPException(401, "Invalid email or password")
    
    return {
        "id": user.id,
        "title": user.title,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "email": user.email,
        "birth_date": user.birth_date.isoformat(),
        "class_type": user.class_type,
        "bio": user.bio,
        "outfit_url": user.outfit_url,
        "current_room_id": user.current_room_id or 1,
        "created_at": user.created_at
    }

@app.post("/api/users/register")
async def register_user(
    title: Optional[str] = Form(None),
    first_name: str = Form(...),
    last_name: str = Form(...),
    email: str = Form(...),
    password: str = Form(...),
    birth_date: str = Form(...),
    class_type: str = Form(...),
    bio: Optional[str] = Form(None),
    avatar: Optional[UploadFile] = File(None),
    cabin_id: Optional[int] = Form(None),
    db: Session = Depends(get_db)
):
    print(f"📝 Register attempt: {email}")
    
    if crud.get_user_by_email(db, email):
        raise HTTPException(400, "Email already registered")
    
    try:
        birth_date_obj = datetime.strptime(birth_date, "%Y-%m-%d").date()
    except ValueError:
        raise HTTPException(400, "Invalid birth_date format")
    
    avatar_data = None
    avatar_mime_type = None
    if avatar and avatar.filename:
        avatar_data = await avatar.read()
        avatar_mime_type = avatar.content_type or "image/jpeg"
    
    user = models.User(
        title=title,
        first_name=first_name,
        last_name=last_name,
        email=email,
        password_hash=password,
        birth_date=birth_date_obj,
        class_type=class_type,
        bio=bio,
        avatar_data=avatar_data,
        avatar_mime_type=avatar_mime_type,
        current_room_id=1
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    
    stat = models.UserStat(user_id=user.id)
    db.add(stat)
    db.commit()
    
    if cabin_id and class_type != 'crew':
        try:
            crud.assign_user_to_cabin(db, user.id, cabin_id)
        except Exception as e:
            print(f"⚠️ Failed to assign cabin: {e}")
    
    return {
        "id": user.id,
        "title": user.title,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "email": user.email,
        "birth_date": user.birth_date.isoformat(),
        "class_type": user.class_type,
        "bio": user.bio,
        "created_at": user.created_at
    }

@app.put("/api/users/{user_id}")
async def update_user(
    user_id: int,
    title: Optional[str] = Form(None),
    first_name: str = Form(...),
    last_name: str = Form(...),
    email: str = Form(...),
    birth_date: str = Form(...),
    class_type: str = Form(...),
    bio: Optional[str] = Form(None),
    password: str = Form(...),
    avatar: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db)
):
    user = crud.get_user(db, user_id)
    if not user:
        raise HTTPException(404, "User not found")
    
    if user.password_hash != password:
        raise HTTPException(403, "Invalid password")
    
    user.title = title or user.title
    user.first_name = first_name
    user.last_name = last_name
    user.email = email
    user.birth_date = datetime.strptime(birth_date, "%Y-%m-%d").date()
    user.class_type = class_type
    user.bio = bio or user.bio
    
    if avatar and avatar.filename:
        avatar_data = await avatar.read()
        user.avatar_data = avatar_data
        user.avatar_mime_type = avatar.content_type or "image/jpeg"
    
    db.commit()
    db.refresh(user)
    
    return {
        "id": user.id,
        "title": user.title,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "email": user.email,
        "birth_date": user.birth_date.isoformat(),
        "class_type": user.class_type,
        "bio": user.bio,
        "created_at": user.created_at
    }

@app.delete("/api/users/{user_id}")
def delete_user(
    user_id: int,
    password: str = None,
    db: Session = Depends(get_db)
):
    user = crud.get_user(db, user_id)
    if not user:
        raise HTTPException(404, "User not found")
    if user.password_hash != password:
        raise HTTPException(403, "Invalid password")
    
    db.delete(user)
    db.commit()
    return {"message": "User deleted"}

@app.get("/api/users/{user_id}/avatar")
def get_avatar(user_id: int, db: Session = Depends(get_db)):
    user = crud.get_user(db, user_id)
    if not user:
        raise HTTPException(404, "User not found")
    if user.avatar_data:
        import base64
        encoded = base64.b64encode(user.avatar_data).decode('utf-8')
        mime_type = user.avatar_mime_type or "image/jpeg"
        return {"avatar": f"data:{mime_type};base64,{encoded}"}
    raise HTTPException(404, "Avatar not found")

# ============================================
# КОМНАТЫ
# ============================================

@app.get("/api/rooms")
def get_rooms(db: Session = Depends(get_db)):
    rooms = crud.get_all_rooms(db)
    return [{
        "id": r.id,
        "name": r.name,
        "description": r.description,
        "is_cabin": r.is_cabin,
        "class_access": r.class_access,
        "has_food": r.has_food,
        "has_sleep": r.has_sleep,
        "has_hygiene": r.has_hygiene
    } for r in rooms]

@app.get("/api/rooms/{room_id}")
def get_room(room_id: int, db: Session = Depends(get_db)):
    room = crud.get_room(db, room_id)
    if not room:
        raise HTTPException(404, "Room not found")
    return {
        "id": room.id,
        "name": room.name,
        "description": room.description,
        "is_cabin": room.is_cabin,
        "class_access": room.class_access,
        "has_food": room.has_food,
        "has_sleep": room.has_sleep,
        "has_hygiene": room.has_hygiene
    }

@app.get("/api/rooms/{room_id}/image")
def get_room_image(room_id: int, db: Session = Depends(get_db)):
    room = crud.get_room(db, room_id)
    if not room or not room.image_data:
        raise HTTPException(404, "Image not found")
    encoded = base64.b64encode(room.image_data).decode('utf-8')
    mime_type = room.image_mime_type or "image/jpeg"
    return {"image": f"data:{mime_type};base64,{encoded}"}

@app.post("/api/rooms")
async def create_room(
    name: str = Form(...),
    description: Optional[str] = Form(None),
    is_cabin: bool = Form(False),
    class_access: Optional[str] = Form(None),
    has_food: bool = Form(False),
    has_sleep: bool = Form(False),
    has_hygiene: bool = Form(False),
    image: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db)
):
    if crud.get_room_by_name(db, name):
        raise HTTPException(400, "Room with this name already exists")
    
    image_data = None
    image_mime_type = None
    if image and image.filename:
        image_data = await image.read()
        image_mime_type = image.content_type or "image/jpeg"
    
    room = models.Room(
        name=name,
        description=description,
        is_cabin=is_cabin,
        class_access=class_access,
        has_food=has_food,
        has_sleep=has_sleep,
        has_hygiene=has_hygiene,
        image_data=image_data,
        image_mime_type=image_mime_type
    )
    db.add(room)
    db.commit()
    db.refresh(room)
    return {"id": room.id, "name": room.name}

@app.delete("/api/rooms/{room_id}")
def delete_room(room_id: int, db: Session = Depends(get_db)):
    room = crud.get_room(db, room_id)
    if not room:
        raise HTTPException(404, "Room not found")
    db.delete(room)
    db.commit()
    return {"message": "Room deleted"}

# ============================================
# КАЮТЫ
# ============================================

@app.get("/api/cabins")
def get_cabins(db: Session = Depends(get_db)):
    cabins = crud.get_all_cabins(db)
    result = []
    for c in cabins:
        room = crud.get_room(db, c.room_id)
        result.append({
            "id": c.id,
            "room_id": c.room_id,
            "room_name": room.name if room else "Unknown",
            "number": c.number,
            "class_type": c.class_type,
            "max_occupancy": c.max_occupancy,
            "current_occupancy": c.current_occupancy,
            "owner_id": c.owner_id
        })
    return result

@app.get("/api/cabins/class/{class_type}")
def get_cabins_by_class(class_type: str, db: Session = Depends(get_db)):
    cabins = crud.get_cabins_by_class(db, class_type)
    result = []
    for c in cabins:
        room = crud.get_room(db, c.room_id)
        result.append({
            "id": c.id,
            "room_id": c.room_id,
            "room_name": room.name if room else "Unknown",
            "number": c.number,
            "class_type": c.class_type,
            "max_occupancy": c.max_occupancy,
            "current_occupancy": c.current_occupancy,
            "owner_id": c.owner_id,
            "available": c.max_occupancy - c.current_occupancy
        })
    return result

@app.post("/api/cabins")
def create_cabin(
    room_id: int = Form(...),
    number: str = Form(...),
    class_type: str = Form(...),
    max_occupancy: int = Form(2),
    db: Session = Depends(get_db)
):
    if crud.get_cabin_by_number(db, number):
        raise HTTPException(400, "Cabin with this number already exists")
    
    cabin = models.Cabin(
        room_id=room_id,
        number=number,
        class_type=class_type,
        max_occupancy=max_occupancy
    )
    db.add(cabin)
    db.commit()
    db.refresh(cabin)
    return {"id": cabin.id, "number": cabin.number}

@app.delete("/api/cabins/{cabin_id}")
def delete_cabin(cabin_id: int, db: Session = Depends(get_db)):
    cabin = crud.get_cabin(db, cabin_id)
    if not cabin:
        raise HTTPException(404, "Cabin not found")
    db.delete(cabin)
    db.commit()
    return {"message": "Cabin deleted"}

@app.post("/api/cabins/{cabin_id}/assign")
def assign_to_cabin(
    cabin_id: int,
    user_id: int = Form(...),
    db: Session = Depends(get_db)
):
    return crud.assign_user_to_cabin(db, user_id, cabin_id)

@app.get("/api/cabins/{cabin_id}/owner")
def get_cabin_owner(cabin_id: int, db: Session = Depends(get_db)):
    cabin = crud.get_cabin(db, cabin_id)
    if not cabin or not cabin.owner_id:
        return {"owner_email": None}
    user = crud.get_user(db, cabin.owner_id)
    return {"owner_email": user.email if user else None}

# ============================================
# WEBSOCKET
# ============================================

@sio.event
async def connect(sid, environ, auth):
    print(f"🔌 Socket.IO connect attempt: {sid}, auth: {auth}")
    user_id = auth.get('user_id') if auth else None
    if user_id:
        active_sessions[sid] = user_id
        db = next(get_db())
        user = crud.get_user(db, user_id)
        if user:
            user.is_online = True
            user.last_seen = datetime.now()
            db.commit()
            room_id = user.current_room_id or 1
            room = crud.get_room(db, room_id)
            room_name = room.name if room else "First Class Grand Salon"
            await sio.enter_room(sid, f"room_{room_id}")
            response = ensure_utf8({
                'status': 'ok',
                'user_id': user_id,
                'room_id': room_id,
                'room_name': room_name
            })
            await sio.emit('connected', response, to=sid)
            response = ensure_utf8({
                'room_id': room_id,
                'room_name': room_name
            })
            await sio.emit('room_joined', response, to=sid)
            print(f"✅ User {user_id} connected to room {room_id} ({room_name})")
            await broadcast_online_users()
        else:
            print(f"❌ User {user_id} not found in DB")
            await sio.emit('error', {'message': 'User not found'}, to=sid)
            await sio.disconnect(sid)
    else:
        print(f"❌ Connection rejected: no user_id")
        await sio.emit('error', {'message': 'No user_id'}, to=sid)
        await sio.disconnect(sid)

@sio.event
async def disconnect(sid):
    user_id = active_sessions.get(sid)
    if user_id:
        db = next(get_db())
        user = crud.get_user(db, user_id)
        if user:
            user.is_online = False
            user.last_seen = datetime.now()
            db.commit()
        del active_sessions[sid]
        print(f"❌ User {user_id} disconnected")
        await broadcast_online_users()

@sio.event
async def send_message(sid, data):
    user_id = active_sessions.get(sid)
    if not user_id:
        print(f"❌ No user_id for sid: {sid}")
        await sio.emit('error', {'message': 'Not authenticated'}, to=sid)
        return
    
    message_text = data.get('message', '').strip()
    message_type = data.get('message_type', 'global')
    
    if not message_text:
        return
    
    print(f"📩 Message from {user_id}: {message_text} ({message_type})")
    
    db = next(get_db())
    user = crud.get_user(db, user_id)
    if not user:
        print(f"❌ User {user_id} not found in DB")
        await sio.emit('error', {'message': 'User not found'}, to=sid)
        return
    
    room_id = user.current_room_id or 1
    room = crud.get_room(db, room_id)
    room_name = room.name if room else "First Class Grand Salon"
    
    new_message = models.Message(
        user_id=user_id,
        room_id=room_id if message_type == 'local' else None,
        room_name=room_name if message_type == 'local' else room_name,
        message_type=message_type,
        message=message_text
    )
    db.add(new_message)
    db.commit()
    db.refresh(new_message)
    
    response = ensure_utf8({
        'id': new_message.id,
        'user_id': user_id,
        'user_name': f"{user.first_name} {user.last_name}",
        'user_title': user.title,
        'message': message_text,
        'message_type': message_type,
        'room_name': room_name,
        'created_at': new_message.created_at.isoformat(),
        'room_id': room_id
    })
    
    print(f"📤 Sending message to {message_type}: {response}")
    
    if message_type == 'global':
        await sio.emit('new_message', response)
    else:
        await sio.emit('new_message', response, room=f"room_{room_id}")

# ============================================
# OUTFIT — ПОЛНОСТЬЮ РАБОЧИЕ ЭНДПОИНТЫ
# ============================================

@app.post("/api/users/{user_id}/outfit")
async def update_outfit(
    user_id: int,
    outfit_url: str = Form(...),
    db: Session = Depends(get_db)
):
    """Сохранить ссылку на одежду персонажа"""
    user = crud.get_user(db, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    user.outfit_url = outfit_url
    db.commit()
    db.refresh(user)
    
    return {"outfit_url": user.outfit_url}

@app.delete("/api/users/{user_id}/outfit")
async def delete_outfit(
    user_id: int,
    db: Session = Depends(get_db)
):
    """Удалить ссылку на одежду персонажа"""
    user = crud.get_user(db, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    user.outfit_url = None
    db.commit()
    db.refresh(user)
    
    return {"message": "Outfit removed"}

# ============================================
# ЭНДПОИНТЫ ДЛЯ ИВЕНТОВ
# ============================================

@app.get("/api/events/active")
def get_active_events(db: Session = Depends(get_db)):
    """Получить активные ивенты для отображения в игре"""
    events = crud.get_active_events(db)
    return [{
        "id": e.id,
        "title": e.title,
        "description": e.description,
        "weather": e.weather,
        "temperature": e.temperature,
        "start_time": e.start_time.isoformat(),
        "end_time": e.end_time.isoformat()
    } for e in events]

@app.get("/api/events")
def get_all_events(db: Session = Depends(get_db)):
    """Получить все ивенты (для админки)"""
    events = crud.get_all_events(db)
    return [{
        "id": e.id,
        "title": e.title,
        "description": e.description,
        "weather": e.weather,
        "temperature": e.temperature,
        "start_time": e.start_time.isoformat(),
        "end_time": e.end_time.isoformat(),
        "is_active": e.is_active,
        "created_at": e.created_at.isoformat()
    } for e in events]

@app.post("/api/events")
def create_event(
    event: schemas.EventCreate,
    db: Session = Depends(get_db)
):
    """Создать новый ивент (админка)"""
    return crud.create_event(db, event)

@app.put("/api/events/{event_id}")
def update_event(
    event_id: int,
    event_update: schemas.EventUpdate,
    db: Session = Depends(get_db)
):
    """Обновить ивент (админка)"""
    event = crud.update_event(db, event_id, event_update)
    if not event:
        raise HTTPException(404, "Event not found")
    return event

@app.delete("/api/events/{event_id}")
def delete_event(
    event_id: int,
    db: Session = Depends(get_db)
):
    """Удалить ивент (админка)"""
    if not crud.delete_event(db, event_id):
        raise HTTPException(404, "Event not found")
    return {"message": "Event deleted"}

# ============================================
# ЗАПУСК
# ============================================

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)