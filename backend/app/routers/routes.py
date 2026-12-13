from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.transport import Bus, Route
from app.schemas.transport import RouteCreate, RouteInfo, RouteUpdate

router = APIRouter(prefix="/routes", tags=["routes"])


def get_route_or_404(session: Session, route_id: str) -> Route:
    route = session.get(Route, route_id)
    if route is None:
        raise HTTPException(status_code=404, detail="Route not found.")
    return route


@router.get("", response_model=list[RouteInfo])
def list_routes(session: Session = Depends(get_db)) -> list[Route]:
    return list(session.scalars(select(Route).order_by(Route.code)))


@router.post("", response_model=RouteInfo, status_code=status.HTTP_201_CREATED)
def create_route(payload: RouteCreate, session: Session = Depends(get_db)) -> Route:
    route = Route(id=f"route-{uuid4().hex}", **payload.model_dump())
    session.add(route)
    try:
        session.commit()
    except IntegrityError as exc:
        session.rollback()
        raise HTTPException(status_code=409, detail="Route code already exists.") from exc
    session.refresh(route)
    return route


@router.get("/{route_id}", response_model=RouteInfo)
def get_route(route_id: str, session: Session = Depends(get_db)) -> Route:
    return get_route_or_404(session, route_id)


@router.patch("/{route_id}", response_model=RouteInfo)
def update_route(
    route_id: str,
    payload: RouteUpdate,
    session: Session = Depends(get_db),
) -> Route:
    route = get_route_or_404(session, route_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(route, field, value)
    try:
        session.commit()
    except IntegrityError as exc:
        session.rollback()
        raise HTTPException(status_code=409, detail="Route code already exists.") from exc
    session.refresh(route)
    return route


@router.delete("/{route_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_route(route_id: str, session: Session = Depends(get_db)) -> Response:
    route = get_route_or_404(session, route_id)
    if session.scalar(select(Bus.id).where(Bus.route_id == route_id).limit(1)):
        raise HTTPException(
            status_code=409,
            detail="Cannot delete a route that still has assigned buses.",
        )
    session.delete(route)
    session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
