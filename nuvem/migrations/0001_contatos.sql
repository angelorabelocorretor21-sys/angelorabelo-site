CREATE TABLE contatos (id INTEGER PRIMARY KEY, dados TEXT NOT NULL, ip TEXT, em INTEGER NOT NULL, no_crm INTEGER NOT NULL DEFAULT 0, tentativas INTEGER NOT NULL DEFAULT 0);
CREATE INDEX contatos_ip ON contatos (ip, em);
CREATE INDEX contatos_fila ON contatos (no_crm, em);
