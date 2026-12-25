def test_health_matches_contract_without_key(client, contract):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == contract("health.json")
