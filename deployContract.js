import fs from 'fs';
import { ethers } from 'ethers';

async function main() {
  const rpcUrl = 'https://mainnet.base.org';
  const provider = new ethers.JsonRpcProvider(rpcUrl);
  
  const privateKey = fs.readFileSync('.env', 'utf8').trim();
  const wallet = new ethers.Wallet(privateKey, provider);

  const artifactPath = '../pacman/artifacts/contracts/PacmanFees.sol/PacmanFees.json';
  const artifact = JSON.parse(fs.readFileSync(artifactPath, 'utf8'));

  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, wallet);
  console.log('Deploying contract to Base Mainnet...');
  
  const contract = await factory.deploy();
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  console.log('Contract deployed to:', address);
}

main().catch(console.error);
