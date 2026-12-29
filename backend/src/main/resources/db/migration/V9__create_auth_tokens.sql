CREATE TABLE auth_tokens (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL,
    token_hash VARCHAR(64) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,

    CONSTRAINT uq_auth_tokens_hash
        UNIQUE (token_hash),

    CONSTRAINT fk_auth_tokens_user
        FOREIGN KEY (user_id) REFERENCES app_users(id)
);

CREATE INDEX ix_auth_tokens_user
    ON auth_tokens(user_id);

CREATE INDEX ix_auth_tokens_expires_at
    ON auth_tokens(expires_at);