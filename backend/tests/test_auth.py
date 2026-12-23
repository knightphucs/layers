"""
LAYERS - Authentication Unit Tests
Test all auth endpoints: register, login, refresh, password reset
"""

from contextlib import asynccontextmanager
from datetime import date

import pytest
import redis.asyncio as aioredis
from httpx import AsyncClient, ASGITransport
from sqlalchemy import func, select, text
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, async_sessionmaker

from app.main import app
from app.core.database import Base, get_db
from app.core.config import settings
from app.models.quest_completion import QuestCompletion
from app.models.user import User
from app.models.user_badge import UserBadge
from app.models.xp_event import XPEvent


@pytest.fixture(scope="function")
async def client():
    """Create async test client with isolated test database."""
    # Use separate test database
    engine = create_async_engine(settings.test_database_url, pool_pre_ping=True)

    async_session = async_sessionmaker(
        engine,
        class_=AsyncSession,
        expire_on_commit=False,
    )

    # Drop and recreate tables for clean state
    async with engine.begin() as conn:
        await conn.execute(text("DROP TABLE IF EXISTS reports CASCADE"))
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)

    # Override the get_db dependency
    async def override_get_db():
        async with async_session() as session:
            try:
                yield session
                await session.commit()
            except Exception:
                await session.rollback()
                raise

    app.dependency_overrides[get_db] = override_get_db

    # Create test client
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac

    # Cleanup
    app.dependency_overrides.clear()
    await engine.dispose()


# =============================================================================
# Test Data
# =============================================================================

TEST_USER = {
    "email": "testuser@layers.app",
    "username": "testuser",
    "password": "TestPass123!"
}

TEST_USER_2 = {
    "email": "another@layers.app",
    "username": "anotheruser",
    "password": "Another123!"
}


# =============================================================================
# Helper Functions
# =============================================================================

async def register_test_user(client, user_data=None):
    """Helper to register a user and return the response."""
    if user_data is None:
        user_data = TEST_USER
    response = await client.post("/api/v1/auth/register", json=user_data)
    return response


async def login_test_user(client, user_data=None):
    """Helper to login a user and return tokens."""
    if user_data is None:
        user_data = TEST_USER
    response = await client.post("/api/v1/auth/login", json={
        "email": user_data["email"],
        "password": user_data["password"]
    })
    return response.json()


# =============================================================================
# Registration Tests
# =============================================================================

class TestRegistration:
    """Tests for /auth/register endpoint"""
    
    @pytest.mark.asyncio
    async def test_register_success(self, client):
        """Test successful user registration."""
        response = await client.post("/api/v1/auth/register", json=TEST_USER)
        
        assert response.status_code == 201
        data = response.json()
        assert "access_token" in data
        assert "refresh_token" in data
        assert data["token_type"] == "bearer"
    
    @pytest.mark.asyncio
    async def test_register_duplicate_email(self, client):
        """Test registration with existing email fails."""
        # First registration
        await client.post("/api/v1/auth/register", json=TEST_USER_2)
        
        # Try to register with same email
        duplicate = {
            "email": TEST_USER_2["email"],
            "username": "different",
            "password": "Different123!"
        }
        response = await client.post("/api/v1/auth/register", json=duplicate)
        
        assert response.status_code == 400
        assert "already registered" in response.json()["detail"].lower()
    
    @pytest.mark.asyncio
    async def test_register_duplicate_username(self, client):
        """Test registration with existing username fails."""
        # First register TEST_USER
        await register_test_user(client)

        # Try to register with same username
        duplicate = {
            "email": "new@layers.app",
            "username": TEST_USER["username"],  # Same username
            "password": "NewPass123!"
        }
        response = await client.post("/api/v1/auth/register", json=duplicate)

        assert response.status_code == 400
        assert "already taken" in response.json()["detail"].lower()
    
    @pytest.mark.asyncio
    async def test_register_weak_password(self, client):
        """Test registration with weak password fails."""
        weak = {
            "email": "weak@layers.app",
            "username": "weakuser",
            "password": "weak"  # Too short, no uppercase, no numbers
        }
        response = await client.post("/api/v1/auth/register", json=weak)
        
        assert response.status_code == 422  # Validation error
    
    @pytest.mark.asyncio
    async def test_register_invalid_email(self, client):
        """Test registration with invalid email fails."""
        invalid = {
            "email": "not-an-email",
            "username": "validuser",
            "password": "ValidPass123!"
        }
        response = await client.post("/api/v1/auth/register", json=invalid)
        
        assert response.status_code == 422


# =============================================================================
# Login Tests
# =============================================================================

class TestLogin:
    """Tests for /auth/login endpoint"""
    
    @pytest.mark.asyncio
    async def test_login_success(self, client):
        """Test successful login."""
        # First register the user
        await register_test_user(client)

        # Then login
        response = await client.post("/api/v1/auth/login", json={
            "email": TEST_USER["email"],
            "password": TEST_USER["password"]
        })

        assert response.status_code == 200
        data = response.json()
        assert "access_token" in data
        assert "refresh_token" in data
    
    @pytest.mark.asyncio
    async def test_login_wrong_password(self, client):
        """Test login with wrong password fails."""
        response = await client.post("/api/v1/auth/login", json={
            "email": TEST_USER["email"],
            "password": "WrongPassword123!"
        })
        
        assert response.status_code == 401
        assert "invalid" in response.json()["detail"].lower()
    
    @pytest.mark.asyncio
    async def test_login_nonexistent_user(self, client):
        """Test login with non-existent email fails."""
        response = await client.post("/api/v1/auth/login", json={
            "email": "nonexistent@layers.app",
            "password": "SomePass123!"
        })
        
        assert response.status_code == 401


# =============================================================================
# Token Tests
# =============================================================================

class TestTokens:
    """Tests for token operations"""
    
    @pytest.mark.asyncio
    async def test_refresh_token(self, client):
        """Test token refresh."""
        # Register and login first
        await register_test_user(client)
        tokens = await login_test_user(client)
        refresh_token = tokens["refresh_token"]

        # Refresh
        response = await client.post("/api/v1/auth/refresh", json={
            "refresh_token": refresh_token
        })

        assert response.status_code == 200
        data = response.json()
        assert "access_token" in data
    
    @pytest.mark.asyncio
    async def test_invalid_refresh_token(self, client):
        """Test refresh with invalid token fails."""
        response = await client.post("/api/v1/auth/refresh", json={
            "refresh_token": "invalid-token"
        })
        
        assert response.status_code == 401


# =============================================================================
# Protected Routes Tests
# =============================================================================

class TestProtectedRoutes:
    """Tests for authenticated endpoints"""
    
    @pytest.mark.asyncio
    async def test_get_me_authenticated(self, client):
        """Test getting current user profile."""
        # Register and login
        await register_test_user(client)
        tokens = await login_test_user(client)
        access_token = tokens["access_token"]

        # Get profile
        response = await client.get(
            "/api/v1/auth/me",
            headers={"Authorization": f"Bearer {access_token}"}
        )

        assert response.status_code == 200
        data = response.json()
        assert data["email"] == TEST_USER["email"].lower()
        assert data["username"] == TEST_USER["username"].lower()
    
    @pytest.mark.asyncio
    async def test_get_me_unauthenticated(self, client):
        """Test accessing protected route without token fails."""
        response = await client.get("/api/v1/auth/me")
        
        assert response.status_code == 403  # Or 401, depends on setup
    
    @pytest.mark.asyncio
    async def test_update_profile(self, client):
        """Test updating user profile."""
        # Register and login
        await register_test_user(client)
        tokens = await login_test_user(client)
        access_token = tokens["access_token"]

        # Update profile
        response = await client.put(
            "/api/v1/auth/me",
            headers={"Authorization": f"Bearer {access_token}"},
            json={"bio": "Hello, I'm testing LAYERS!"}
        )

        assert response.status_code == 200
        assert response.json()["bio"] == "Hello, I'm testing LAYERS!"


# =============================================================================
# Utility Endpoint Tests
# =============================================================================

class TestUtilityEndpoints:
    """Tests for utility endpoints"""
    
    @pytest.mark.asyncio
    async def test_check_email_taken(self, client):
        """Test checking if email is taken."""
        # Register user first
        await register_test_user(client)

        response = await client.get(f"/api/v1/auth/check-email/{TEST_USER['email']}")

        assert response.status_code == 200
        assert response.json()["available"] == False
    
    @pytest.mark.asyncio
    async def test_check_email_available(self, client):
        """Test checking if email is available."""
        response = await client.get("/api/v1/auth/check-email/available@layers.app")
        
        assert response.status_code == 200
        assert response.json()["available"] == True
    
    @pytest.mark.asyncio
    async def test_check_username_taken(self, client):
        """Test checking if username is taken."""
        # Register user first
        await register_test_user(client)

        response = await client.get(f"/api/v1/auth/check-username/{TEST_USER['username']}")

        assert response.status_code == 200
        assert response.json()["available"] == False


# =============================================================================
# Run Tests
# =============================================================================

if __name__ == "__main__":
    pytest.main([__file__, "-v", "--asyncio-mode=auto"])


# =============================================================================
# Account Deletion Helpers
# =============================================================================

AVATAR = "avatars/0123456789abcdef0123456789abcdef.jpg"


@asynccontextmanager
async def _test_session():
    engine = create_async_engine(settings.test_database_url)
    try:
        async with async_sessionmaker(engine, expire_on_commit=False)() as session:
            yield session
            await session.commit()
    finally:
        await engine.dispose()


async def _user_id(email):
    async with _test_session() as db:
        return await db.scalar(select(User.id).where(User.email == email))


async def _set_avatar(email, avatar_url):
    async with _test_session() as db:
        user = await db.scalar(select(User).where(User.email == email))
        user.avatar_url = avatar_url


async def _seed_progress(email):
    async with _test_session() as db:
        user = await db.scalar(select(User).where(User.email == email))
        user.experience_points, user.level = 2500, 3
        user.current_streak, user.longest_streak = 4, 9
        user.last_quest_date = date(2026, 1, 1)
        db.add(XPEvent(user_id=user.id, event_type="DAILY_QUEST", amount=50))
        db.add(UserBadge(user_id=user.id, badge_id="test_badge"))
        db.add(QuestCompletion(
            user_id=user.id, quest_id="test_quest",
            quest_date=date(2026, 1, 1), xp_awarded=50,
        ))


async def _progress(who):
    """(user, (xp events, badges, quest completions))"""
    async with _test_session() as db:
        user = await db.scalar(select(User).where(who))
        counts = []
        for model in (XPEvent, UserBadge, QuestCompletion):
            counts.append(await db.scalar(
                select(func.count()).where(model.user_id == user.id)
            ))
        return user, tuple(counts)


@pytest.fixture
def removed_objects(monkeypatch):
    """Object names passed to MinIO's remove_object."""
    removed = []

    class FakeMinio:
        def remove_object(self, bucket, object_name):
            removed.append(object_name)

    monkeypatch.setattr("app.core.storage._get_client", lambda: FakeMinio())
    return removed


@pytest.fixture
async def leaderboard_redis(monkeypatch):
    """A real Redis on a scratch database index."""
    redis = aioredis.from_url("redis://localhost:6379/15", decode_responses=True)
    try:
        await redis.ping()
    except Exception:  # noqa: BLE001
        pytest.skip("Redis not running")
    await redis.flushdb()
    monkeypatch.setattr(
        "app.services.leaderboard_service.get_optional_redis", lambda: redis
    )
    yield redis
    await redis.flushdb()
    await redis.aclose()


# =============================================================================
# Permanent Account Deletion Tests
# =============================================================================

class TestPermanentDeletion:
    """POST /auth/me/delete, the request the mobile app sends."""

    @staticmethod
    async def _delete(client, access_token, password):
        return await client.post(
            "/api/v1/auth/me/delete",
            json={"password": password},
            headers={"Authorization": f"Bearer {access_token}"},
        )

    @pytest.mark.asyncio
    async def test_correct_password_deletes_account(self, client):
        tokens = (await register_test_user(client)).json()

        response = await self._delete(
            client, tokens["access_token"], TEST_USER["password"]
        )

        assert response.status_code == 200, response.text
        # Outstanding tokens die with the account
        me = await client.get(
            "/api/v1/auth/me",
            headers={"Authorization": f"Bearer {tokens['access_token']}"},
        )
        assert me.status_code == 403
        refreshed = await client.post(
            "/api/v1/auth/refresh",
            json={"refresh_token": tokens["refresh_token"]},
        )
        assert refreshed.status_code in (401, 403)
        login = await client.post("/api/v1/auth/login", json={
            "email": TEST_USER["email"],
            "password": TEST_USER["password"],
        })
        assert login.status_code == 401
        # PII is anonymized, so the email is free again
        email = await client.get(f"/api/v1/auth/check-email/{TEST_USER['email']}")
        assert email.json()["available"] is True

    @pytest.mark.asyncio
    async def test_wrong_password_keeps_account(self, client):
        tokens = (await register_test_user(client)).json()

        response = await self._delete(client, tokens["access_token"], "WrongPass123!")

        assert response.status_code == 400, response.text
        # The mobile app matches this exact string to translate it
        assert response.json()["detail"] == "Password is incorrect"
        me = await client.get(
            "/api/v1/auth/me",
            headers={"Authorization": f"Bearer {tokens['access_token']}"},
        )
        assert me.status_code == 200

    # -- erasure of gamification data and the avatar file -----------------

    @pytest.mark.asyncio
    async def test_erases_xp_badges_and_streaks_only_for_that_user(self, client):
        tokens = (await register_test_user(client)).json()
        await register_test_user(client, TEST_USER_2)
        await _seed_progress(TEST_USER["email"])
        await _seed_progress(TEST_USER_2["email"])
        deleted_id = await _user_id(TEST_USER["email"])

        response = await self._delete(
            client, tokens["access_token"], TEST_USER["password"]
        )

        assert response.status_code == 200, response.text
        user, rows = await _progress(User.id == deleted_id)
        assert rows == (0, 0, 0)
        assert (user.experience_points, user.level) == (0, 1)
        assert (user.current_streak, user.longest_streak) == (0, 0)
        assert user.last_quest_date is None
        other, other_rows = await _progress(User.email == TEST_USER_2["email"])
        assert other_rows == (1, 1, 1)
        assert (other.experience_points, other.current_streak) == (2500, 4)

    @pytest.mark.asyncio
    @pytest.mark.parametrize("stored", [
        AVATAR,
        f"http://192.168.1.5:8000/api/v1/files/{AVATAR}",
    ])
    async def test_removes_avatar_file(self, client, removed_objects, stored):
        tokens = (await register_test_user(client)).json()
        await _set_avatar(TEST_USER["email"], stored)

        await self._delete(client, tokens["access_token"], TEST_USER["password"])

        assert removed_objects == [AVATAR]

    @pytest.mark.asyncio
    async def test_keeps_avatar_file_another_account_uses(
        self, client, removed_objects
    ):
        tokens = (await register_test_user(client)).json()
        await register_test_user(client, TEST_USER_2)
        await _set_avatar(TEST_USER_2["email"], AVATAR)
        await _set_avatar(TEST_USER["email"], f"http://x/api/v1/files/{AVATAR}")

        response = await self._delete(
            client, tokens["access_token"], TEST_USER["password"]
        )

        assert response.status_code == 200, response.text
        assert removed_objects == []

    @pytest.mark.asyncio
    async def test_wrong_password_erases_nothing(self, client, removed_objects):
        tokens = (await register_test_user(client)).json()
        await _seed_progress(TEST_USER["email"])
        await _set_avatar(TEST_USER["email"], AVATAR)

        await self._delete(client, tokens["access_token"], "WrongPass123!")

        _, rows = await _progress(User.email == TEST_USER["email"])
        assert rows == (1, 1, 1)
        assert removed_objects == []

    @pytest.mark.asyncio
    async def test_storage_and_redis_outage_do_not_block_deletion(
        self, client, monkeypatch
    ):
        def broken(*args, **kwargs):
            raise ConnectionError("down")

        monkeypatch.setattr("app.core.storage._get_client", broken)
        monkeypatch.setattr(
            "app.services.leaderboard_service.get_optional_redis",
            lambda: aioredis.from_url("redis://localhost:1/0"),
        )
        tokens = (await register_test_user(client)).json()
        await _set_avatar(TEST_USER["email"], AVATAR)

        response = await self._delete(
            client, tokens["access_token"], TEST_USER["password"]
        )

        assert response.status_code == 200, response.text

    @pytest.mark.asyncio
    async def test_removes_user_from_every_leaderboard(
        self, client, leaderboard_redis
    ):
        tokens = (await register_test_user(client)).json()
        user_id = str(await _user_id(TEST_USER["email"]))
        boards = ["lb:global", "lb:weekly:2026-W01", "lb:district:test"]
        for board in boards:
            await leaderboard_redis.zadd(board, {user_id: 10, "someone-else": 5})

        await self._delete(client, tokens["access_token"], TEST_USER["password"])

        for board in boards:
            assert await leaderboard_redis.zrange(board, 0, -1) == ["someone-else"]
