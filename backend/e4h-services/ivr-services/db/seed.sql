INSERT INTO users (name, phone_number, language, status) VALUES
    ('Bhuvan', '916361782350', 'kn', 'active'),
    ('Gokul', '918860435279', 'hi', 'active');

INSERT INTO assets (user_id, asset_name, location, status) VALUES
    (1, 'Solar Pump', 'Field 1', 'active'),
    (1, 'Solar Dryer', 'Field 1', 'active'),
    (1, 'Solar Water Heater', 'Home', 'active'),
    (2, 'Solar Pump', 'Field 2', 'active');

INSERT INTO issue_types (issue_name, status) VALUES
    ('Asset Not Working', 'active'),
    ('Performance Issue', 'active'),
    ('Physical Damage', 'active'),
    ('Other Issue', 'active');