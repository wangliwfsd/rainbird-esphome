"""Generate local credentials for a fresh build of the Rain Bird examples."""

import base64
from pathlib import Path
import secrets


def main():
    path = Path(__file__).resolve().parents[1] / "examples" / "secrets.yaml"
    try:
        path.touch(mode=0o600, exist_ok=False)
    except FileExistsError:
        raise SystemExit(
            f"{path} already exists. Keep existing keys and add any missing ones."
        ) from None
    api_key = base64.b64encode(secrets.token_bytes(32)).decode()
    path.write_text(
        f'wifi_ap_password: "{secrets.token_hex(8)}"\n'
        f'web_password: "{secrets.token_hex(8)}"\n'
        f'ota_password: "{secrets.token_hex(16)}"\n'
        f'api_encryption_key: "{api_key}"\n'
    )


if __name__ == "__main__":
    main()
