import base64
def encode(a):
    return base64.b64encode(a.tobytes()).decode()
