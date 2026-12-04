-- Dec 4 2026 (Khaled): new product photos, 4 per colour, all 4:5.
-- Order per colour: on-model front (first photo, home card) · flat (home-card second look) · on-model back · close-up.
-- Data only; on a fresh database (CI) there are no colourways yet, so this changes nothing and the seed adds the same list.
DELETE FROM media WHERE colorway_id IN (
  SELECT c.id FROM colorways c JOIN products p ON p.id = c.product_id WHERE p.slug = 'quiet-confidence');
INSERT INTO media (colorway_id, src, alt_en, width, height, kind, position)
SELECT c.id, v.src, v.alt, v.w, v.h, v.kind, v.pos
FROM (VALUES
  ('cream', '/images/white-front.jpg', 'Girl in the white Quiet Confidence quarter-zip with a burgundy collar, black leggings and a burgundy cap', 1600, 2000, 'model', 0),
  ('cream', '/images/white-flat.jpg', 'White quarter-zip laid flat: burgundy collar, ring-pull zip and burgundy QUIET CONFIDENCE embroidery', 1600, 2000, 'flat', 1),
  ('cream', '/images/white-back.jpg', 'Back of the white quarter-zip: burgundy collar and curved hem', 1600, 2000, 'model', 2),
  ('cream', '/images/white-cuff.jpg', 'White cuff embroidered in burgundy: do what you love, love what you do', 1444, 1805, 'detail', 3),
  ('burgundy', '/images/burgundy-front.jpg', 'Girl in the burgundy Quiet Confidence quarter-zip with a white collar and wide-leg jeans', 1600, 2000, 'model', 0),
  ('burgundy', '/images/burgundy-flat.jpg', 'Burgundy quarter-zip laid flat: white collar, ring-pull zip and white QUIET CONFIDENCE embroidery', 1600, 2000, 'flat', 1),
  ('burgundy', '/images/burgundy-back.jpg', 'Back of the burgundy quarter-zip: white collar and curved hem', 1600, 2000, 'model', 2),
  ('burgundy', '/images/burgundy-detail.jpg', 'Close-up of the burgundy quarter-zip: white collar, ring-pull zip and white sleeve embroidery', 1245, 1556, 'detail', 3)
) AS v(code, src, alt, w, h, kind, pos)
JOIN colorways c ON c.code = v.code
JOIN products p ON p.id = c.product_id AND p.slug = 'quiet-confidence';
