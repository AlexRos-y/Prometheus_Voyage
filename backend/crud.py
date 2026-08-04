from sqlalchemy.orm import Session
from sqlalchemy import desc
from backend import models, schemas
from datetime import datetime

def get_users(db: Session):
    return db.query(models.User).all()

def get_user(db: Session, user_id: int):
    return db.query(models.User).filter(models.User.id == user_id).first()

def get_user_by_email(db: Session, email: str):
    return db.query(models.User).filter(models.User.email == email).first()

def create_user(db: Session, user: schemas.UserCreate):
    db_user = models.User(
        title=user.title,
        first_name=user.first_name,
        last_name=user.last_name,
        email=user.email,
        password_hash=user.password,
        birth_date=user.birth_date,
        class_type=user.class_type,
        bio=user.bio
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    
    stat = models.UserStat(user_id=db_user.id)
    db.add(stat)
    db.commit()
    
    return db_user

def get_all_rooms(db: Session):
    return db.query(models.Room).all()

def get_room(db: Session, room_id: int):
    return db.query(models.Room).filter(models.Room.id == room_id).first()

def get_room_by_name(db: Session, name: str):
    return db.query(models.Room).filter(models.Room.name == name).first()

def get_all_cabins(db: Session):
    return db.query(models.Cabin).all()

def get_cabin(db: Session, cabin_id: int):
    return db.query(models.Cabin).filter(models.Cabin.id == cabin_id).first()

def get_cabin_by_number(db: Session, number: str):
    return db.query(models.Cabin).filter(models.Cabin.number == number).first()

def get_cabins_by_class(db: Session, class_type: str):
    return db.query(models.Cabin).filter(models.Cabin.class_type == class_type).all()

def assign_user_to_cabin(db: Session, user_id: int, cabin_id: int):
    cabin = get_cabin(db, cabin_id)
    if not cabin:
        raise HTTPException(404, "Cabin not found")
    
    if cabin.current_occupancy >= cabin.max_occupancy:
        raise HTTPException(400, "Cabin is full")
    
    if cabin.current_occupancy == 0:
        cabin.owner_id = user_id
    
    user_cabin = models.UserCabin(
        user_id=user_id,
        cabin_id=cabin_id
    )
    db.add(user_cabin)
    db.commit()
    
    cabin.current_occupancy += 1
    db.commit()
    
    return {"message": "Assigned"}


# ============================================
# ИВЕНТЫ
# ============================================

def get_active_events(db: Session):
    """Получить все активные ивенты на текущий момент"""
    from datetime import datetime
    now = datetime.now()
    return db.query(models.Event).filter(
        models.Event.is_active == True,
        models.Event.start_time <= now,
        models.Event.end_time >= now
    ).order_by(models.Event.start_time).all()

def get_all_events(db: Session):
    """Получить все ивенты (для админки)"""
    return db.query(models.Event).order_by(models.Event.start_time.desc()).all()

def get_event(db: Session, event_id: int):
    return db.query(models.Event).filter(models.Event.id == event_id).first()

def create_event(db: Session, event: schemas.EventCreate, user_id: int = None):
    db_event = models.Event(
        title=event.title,
        description=event.description,
        weather=event.weather,
        temperature=event.temperature,
        start_time=event.start_time,
        end_time=event.end_time,
        created_by=user_id
    )
    db.add(db_event)
    db.commit()
    db.refresh(db_event)
    return db_event

def update_event(db: Session, event_id: int, event_update: schemas.EventUpdate):
    event = db.query(models.Event).filter(models.Event.id == event_id).first()
    if not event:
        return None
    
    update_data = event_update.dict(exclude_unset=True)
    for key, value in update_data.items():
        if value is not None:
            setattr(event, key, value)
    
    db.commit()
    db.refresh(event)
    return event

def delete_event(db: Session, event_id: int):
    event = db.query(models.Event).filter(models.Event.id == event_id).first()
    if event:
        db.delete(event)
        db.commit()
        return True
    return False