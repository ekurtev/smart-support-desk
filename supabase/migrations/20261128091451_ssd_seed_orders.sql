-- Seed orders from EAIA_Izpit_Prilozhenia.xlsx sheet "orders" (dates relative to the day the migration runs)
-- plus two orders with the owner's email so the reply emails can be received (HT-10429: R2 path, HT-10430: R3 path).

insert into public.orders (order_number, customer_name, customer_email, product, purchase_date, amount_eur, delivery_status) values
  ('HT-10421', 'Мария Петрова',       'maria.petrova@example.com', 'HT Plug Mini (2 бр.)', current_date - 5,  39.80, 'Доставена'),
  ('HT-10422', 'Георги Иванов',       'georgi.ivanov@example.com', 'HT Cam Outdoor',       current_date - 12, 149.00, 'Доставена'),
  ('HT-10423', 'Елена Димитрова',     'elena.d@example.com',       'HT Thermo 2',          current_date - 45, 129.00, 'Доставена'),
  ('HT-10424', 'Николай Стоянов',     'n.stoyanov@example.com',    'HT Hub + 3 сензора',   (current_date - interval '30 months')::date, 199.00, 'Доставена'),
  ('HT-10425', 'Anna Schmidt',        'anna.schmidt@example.de',   'HT Cam Indoor',        current_date - 3,  59.00, 'В движение'),
  ('HT-10426', 'Иван Колев',          'ivan.kolev@example.com',    'HT Plug Mini',         current_date - 20, 19.90, 'Доставена'),
  ('HT-10427', 'Десислава Маринова',  'desi.marinova@example.com', 'HT Thermo 2',          current_date - 8,  129.00, 'Доставена'),
  ('HT-10428', 'Петър Георгиев',      'p.georgiev@example.com',    'HT Hub',               current_date - 2,  89.00, 'Неизпратена'),
  ('HT-10429', 'Елиан Куртев',        'eliankurtev@gmail.com',     'HT Plug Mini',         current_date - 4,  24.90, 'Доставена'),
  ('HT-10430', 'Елиан Куртев',        'eliankurtev@gmail.com',     'HT Cam Outdoor',       current_date - 10, 149.00, 'Доставена')
on conflict (order_number) do nothing;
