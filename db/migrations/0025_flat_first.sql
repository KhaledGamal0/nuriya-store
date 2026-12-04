-- Dec 4 2026 (Khaled): the shirt-only (flat) photo opens each colour, then the model. Data only.
UPDATE media SET position = CASE
  WHEN src LIKE '%-flat.jpg' THEN 0
  WHEN src LIKE '%-front.jpg' THEN 1
  ELSE position END
WHERE src IN ('/images/white-flat.jpg', '/images/white-front.jpg', '/images/burgundy-flat.jpg', '/images/burgundy-front.jpg');
