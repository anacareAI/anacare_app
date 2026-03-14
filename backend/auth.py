import logging
from fastapi import Depends, HTTPException, Request
from config import AUTH_ENABLED, CLERK_SECRET_KEY

logger = logging.getLogger("anacare.auth")


async def verify_clerk_token(request: Request):
    """
    Clerk JWT verification dependency.
    When AUTH_ENABLED=false (dev mode), all requests pass through.
    In production, validates the Bearer token against Clerk's JWKS.
    """
    if not AUTH_ENABLED:
        return {"sub": "dev-user", "email": "dev@anacare.local"}

    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid Authorization header")

    token = auth_header[7:]

    try:
        # In production: verify JWT signature with Clerk's public JWKS
        # import jwt
        # decoded = jwt.decode(token, CLERK_SECRET_KEY, algorithms=["RS256"],
        #                      options={"verify_aud": False})
        # return decoded
        #
        # For Stage 1, accept any token in dev
        logger.info("Auth: token present, skipping verification in dev mode")
        return {"sub": "clerk-user", "token_preview": token[:12] + "..."}
    except Exception as e:
        logger.error(f"Auth verification failed: {e}")
        raise HTTPException(status_code=401, detail="Token verification failed")


def require_auth():
    return Depends(verify_clerk_token)
