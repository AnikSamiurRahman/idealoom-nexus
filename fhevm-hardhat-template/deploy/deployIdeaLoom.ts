import { DeployFunction } from "hardhat-deploy/types";
import { HardhatRuntimeEnvironment } from "hardhat/types";

const func: DeployFunction = async function (hre: HardhatRuntimeEnvironment) {
  const { deployer } = await hre.getNamedAccounts();
  const { deploy } = hre.deployments;

  const deployedIdeaLoom = await deploy("IdeaLoomNexus", {
    from: deployer,
    log: true,
  });

  console.log(`IdeaLoomNexus contract deployed at: `, deployedIdeaLoom.address);
  console.log(`Deployer (admin): `, deployer);
};

export default func;
func.id = "deploy_idealoom"; // id required to prevent reexecution
func.tags = ["IdeaLoomNexus"];

