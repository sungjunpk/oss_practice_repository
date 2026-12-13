FROM python:3.13-slim
WORKDIR /app
COPY pyproject.toml README.md LICENSE ./
COPY deeptrader ./deeptrader
RUN pip install --no-cache-dir . && useradd -m app
USER app
CMD ["python", "-c", "import deeptrader; from deeptrader.indicators import sma, rsi; print('deeptrader', deeptrader.__version__); print('sma', sma([1, 2, 3, 4, 5], 2)); print('rsi', rsi([1, 2, 3, 2, 4], 2))"]
