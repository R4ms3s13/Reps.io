import threading

from flask import Flask, jsonify

from infrastructure.messaging.consumer import start_consuming

app = Flask(__name__)


@app.route('/health')
def health():
    return jsonify({'status': 'ok'})


if __name__ == '__main__':
    threading.Thread(target=start_consuming, daemon=True).start()
    app.run(host='0.0.0.0', port=5000)
