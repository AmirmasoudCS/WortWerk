-- Local development only. Use a strong password on a real server.
CREATE ROLE wortwerk LOGIN PASSWORD 'wortwerk';
CREATE DATABASE wortwerk OWNER wortwerk;
CREATE DATABASE wortwerk_test OWNER wortwerk;