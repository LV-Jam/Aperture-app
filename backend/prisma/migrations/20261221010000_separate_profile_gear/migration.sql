ALTER TABLE "User"
ADD COLUMN "gearLenses" JSONB NOT NULL DEFAULT '[]';

UPDATE "User" AS user_profile
SET
  "gearCameras" = (
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object('cameraMake', camera_make, 'cameraModel', camera_model)
        ORDER BY camera_model
      ),
      '[]'::jsonb
    )
    FROM (
      SELECT DISTINCT ON (lower(trim(item->>'cameraModel')))
        COALESCE(trim(item->>'cameraMake'), '') AS camera_make,
        trim(item->>'cameraModel') AS camera_model
      FROM jsonb_array_elements(
        CASE
          WHEN jsonb_typeof(user_profile."gearCameras") = 'array'
            THEN user_profile."gearCameras"
          ELSE '[]'::jsonb
        END
      ) AS gear_item(item)
      WHERE NULLIF(trim(item->>'cameraModel'), '') IS NOT NULL
      ORDER BY lower(trim(item->>'cameraModel')), trim(item->>'cameraModel')
    ) AS unique_cameras
  ),
  "gearLenses" = (
    SELECT COALESCE(jsonb_agg(lens_id ORDER BY lens_id), '[]'::jsonb)
    FROM (
      SELECT DISTINCT ON (lower(trim(item->>'lensModel')))
        trim(item->>'lensModel') AS lens_id
      FROM jsonb_array_elements(
        CASE
          WHEN jsonb_typeof(user_profile."gearCameras") = 'array'
            THEN user_profile."gearCameras"
          ELSE '[]'::jsonb
        END
      ) AS gear_item(item)
      WHERE NULLIF(trim(item->>'lensModel'), '') IS NOT NULL
      ORDER BY lower(trim(item->>'lensModel')), trim(item->>'lensModel')
    ) AS unique_lenses
  );
